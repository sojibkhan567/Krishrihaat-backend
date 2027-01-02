// src/modules/payment/payment.service.ts
import { db } from "../../config/db.js";
import { ApiError } from "../../common/ApiError.js";
import { stripe } from "../../lib/stripe.js";
import { env } from "../../config/env.js";
import {
  createOrder,
  getOrderById,
  confirmOrderPayment,
  markOrderPaymentFailed,
} from "../order/order.service.js";
import type { Payment } from "./payment.types.js";
import type { CreateOrderInput } from "../order/order.validation.js";

const payments = () => db.collection<Payment>("payments");

export async function ensurePaymentIndexes() {
  await payments().createIndex({ orderId: 1 });
  await payments().createIndex({ batchId: 1 });
  await payments().createIndex({ status: 1 });
  await payments().createIndex({ tranId: 1 });
  await payments().createIndex({ stripeSessionId: 1 }, { unique: true });
}

// Order creation + Stripe Checkout Session creation, in one request.
export async function placeOrderAndCreateCheckout(
  buyer: { id: string; name: string; email: string; phone?: string },
  input: CreateOrderInput,
) {
  const order = await createOrder(buyer, input);

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: order.buyerEmail,
    client_reference_id: order.tranId,
    line_items: [
      {
        price_data: {
          currency: "bdt",
          unit_amount: Math.round(order.totalAmount * 100), // smallest unit (poisha)
          product_data: {
            name: order.batchTitle,
            description: `${order.kg}kg × ৳${order.pricePerKg}/kg from ${order.farmName}`,
          },
        },
        quantity: 1,
      },
    ],
    success_url: `${env.frontendUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.frontendUrl}/payment/fail?session_id={CHECKOUT_SESSION_ID}`,
    metadata: { orderId: order._id!.toString(), tranId: order.tranId },
  });

  return { order, checkoutUrl: session.url! };
}

async function recordPayment(data: Omit<Payment, "_id" | "createdAt">) {
  const existing = await payments().findOne({
    stripeSessionId: data.stripeSessionId,
  });
  if (existing) return existing; // idempotent — webhook + verify-on-return can both fire
  const payment: Payment = { ...data, createdAt: new Date() };
  await payments().insertOne(payment);
  return payment;
}

// The single source of truth for confirming a session — called by BOTH the
// webhook and the frontend's verify-on-return call. Safe to call twice.
export async function confirmFromStripeSession(sessionId: string) {
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent"],
  });

  const orderId = session.metadata?.orderId;
  if (!orderId) throw new ApiError(400, "Session has no associated order");

  const order = await getOrderById(orderId);

  if (session.payment_status === "paid") {
    const paymentIntent = session.payment_intent;
    const paymentIntentId =
      typeof paymentIntent === "string" ? paymentIntent : paymentIntent?.id;

    const payment = await recordPayment({
      orderId: order._id!,
      batchId: order.batchId,
      tranId: order.tranId,
      stripeSessionId: session.id,
      stripePaymentIntentId: paymentIntentId,
      amount: (session.amount_total ?? 0) / 100,
      currency: "BDT",
      status: "VALID",
      paymentMethod: session.payment_method_types?.[0] ?? "card",
      buyerEmail: order.buyerEmail,
      operatorEmail: order.operatorEmail,
      cropName: order.cropName,
    });

    const updatedOrder = await confirmOrderPayment(order._id!);
    return { order: updatedOrder, payment, resultStatus: "success" as const };
  }

  if (session.status === "expired") {
    const payment = await recordPayment({
      orderId: order._id!,
      batchId: order.batchId,
      tranId: order.tranId,
      stripeSessionId: session.id,
      amount: (session.amount_total ?? order.totalAmount * 100) / 100,
      currency: "BDT",
      status: "CANCELLED",
      buyerEmail: order.buyerEmail,
      operatorEmail: order.operatorEmail,
      cropName: order.cropName,
    });
    await markOrderPaymentFailed(order._id!);
    return {
      order: await getOrderById(orderId),
      payment,
      resultStatus: "failed" as const,
    };
  }

  // Still open/unpaid — buyer hasn't completed checkout yet, or cancelled before paying.
  return { order, payment: null, resultStatus: "failed" as const };
}

export async function recordFailedPayment(sessionId: string) {
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const orderId = session.metadata?.orderId;
  if (!orderId) return;
  const order = await getOrderById(orderId);

  await recordPayment({
    orderId: order._id!,
    batchId: order.batchId,
    tranId: order.tranId,
    stripeSessionId: session.id,
    amount: (session.amount_total ?? order.totalAmount * 100) / 100,
    currency: "BDT",
    status: "FAILED",
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });

  await markOrderPaymentFailed(order._id!);
}

// Webhook event dispatcher — this is the AUTHORITATIVE confirmation path;
// it fires even if the buyer closes the tab before the redirect happens.
export async function handleStripeWebhookEvent(
  event: import("stripe").Stripe.Event,
) {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data
        .object as import("stripe").Stripe.Checkout.Session;
      await confirmFromStripeSession(session.id);
      break;
    }
    case "checkout.session.expired": {
      const session = event.data
        .object as import("stripe").Stripe.Checkout.Session;
      await confirmFromStripeSession(session.id);
      break;
    }
    case "payment_intent.payment_failed": {
      const intent = event.data.object as import("stripe").Stripe.PaymentIntent;
      const sessions = await stripe.checkout.sessions.list({
        payment_intent: intent.id,
        limit: 1,
      });
      const session = sessions.data[0];
      if (session) await recordFailedPayment(session.id);
      break;
    }
    default:
      break;
  }
}

export const listUserPayments = (buyerEmail: string) =>
  payments().find({ buyerEmail }).sort({ createdAt: -1 }).toArray();

export function listAllPayments(filter: { status?: Payment["status"] }) {
  const query: Record<string, unknown> = {};
  if (filter.status) query.status = filter.status;
  return payments().find(query).sort({ createdAt: -1 }).toArray();
}

export async function getTotalValidRevenue(
  matchExtra: Record<string, unknown> = {},
) {
  const [result] = await payments()
    .aggregate([
      { $match: { status: "VALID", ...matchExtra } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ])
    .toArray();
  return result?.total ?? 0;
}
