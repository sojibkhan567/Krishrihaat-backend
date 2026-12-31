// src/modules/payment/payment.service.ts
import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";
import { ApiError } from "../../common/ApiError.js";
import { stripe } from "../../lib/stripe.js";
import { env } from "../../config/env.js";
import {
  createOrder,
  getOrderById,
  getOrderByTranId,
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

// Rule 1: buyer pre-orders N kg → order saved 'pending'/'unpaid' with a unique
// tranId → a Stripe Checkout Session is created in the same request.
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
    success_url: `${env.frontendUrl}/payment/result?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.frontendUrl}/payment/result?session_id={CHECKOUT_SESSION_ID}&cancelled=true`,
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

// Used by BOTH the "verify on return" endpoint and the webhook — must be safe to call twice for the same session.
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
      resultStatus: "cancelled" as const,
    };
  }

  // Still open / unpaid — buyer hasn't completed checkout yet.
  return { order, payment: null, resultStatus: "pending" as const };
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
      await confirmFromStripeSession(session.id); // handles the "expired" → CANCELLED branch above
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

export const getOperatorRevenue = (operatorEmail: string) =>
  getTotalValidRevenue({ operatorEmail });

export function getRevenueByCropCategory() {
  return payments()
    .aggregate([
      { $match: { status: "VALID" } },
      {
        $lookup: {
          from: "crops",
          localField: "cropName",
          foreignField: "name",
          as: "crop",
        },
      },
      { $unwind: { path: "$crop", preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ["$crop.category", "Other"] },
          revenue: { $sum: "$amount" },
        },
      },
      { $project: { _id: 0, category: "$_id", revenue: 1 } },
      { $sort: { revenue: -1 } },
    ])
    .toArray();
}

export function getMonthlyOrderCounts() {
  return db
    .collection("orders")
    .aggregate([
      { $match: { status: { $ne: "cancelled" } } },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
      {
        $project: { _id: 0, year: "$_id.year", month: "$_id.month", count: 1 },
      },
    ])
    .toArray();
}
