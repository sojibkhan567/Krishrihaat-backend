// src/modules/payment/payment.service.ts
import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";
import { ApiError } from "../../common/ApiError.js";
import {
  initiateSslcommerzPayment,
  validateSslcommerzPayment,
} from "../../lib/sslcommerz.js";
import {
  assertOrderOwnership,
  getOrderByTranId,
  confirmOrderPayment,
  markOrderPaymentFailed,
  markOrderPaymentCancelled,
} from "../order/order.service.js";
import type { Payment } from "./payment.types.js";

const payments = () => db.collection<Payment>("payments");

export async function ensurePaymentIndexes() {
  await payments().createIndex({ orderId: 1 });
  await payments().createIndex({ batchId: 1 });
  await payments().createIndex({ status: 1 });
  await payments().createIndex({ tranId: 1 });
}

export async function initiatePayment(orderId: string, buyerId: string) {
  const order = await assertOrderOwnership(orderId, buyerId);

  const response = await initiateSslcommerzPayment({
    tranId: order.tranId,
    totalAmount: order.totalAmount,
    cusName: order.buyerName,
    cusEmail: order.buyerEmail,
    cusPhone: order.buyerPhone ?? "01700000000",
    cusAddress: order.deliveryAddress,
    cusCity: order.deliveryDistrict,
    productName: order.batchTitle,
  });

  if (response.status !== "SUCCESS" || !response.GatewayPageURL) {
    throw new ApiError(
      502,
      response.failedreason ?? "Could not initiate payment with SSLCommerz",
    );
  }

  return { gatewayUrl: response.GatewayPageURL };
}

async function recordPayment(data: Omit<Payment, "_id" | "createdAt">) {
  const payment: Payment = { ...data, createdAt: new Date() };
  await payments().insertOne(payment);
  return payment;
}

// Shared by both the success redirect and the IPN callback — SSLCommerz calls
// both, and either can arrive first, so this must be safe to run more than once.
export async function processValidatedPayment(tranId: string, valId: string) {
  const order = await getOrderByTranId(tranId);

  // Already processed by the other callback path — don't double-insert or double-decrement stock.
  const existing = await payments().findOne({ tranId, status: "VALID" });
  if (existing) return { order, payment: existing };

  const validation = await validateSslcommerzPayment(valId);

  if (validation.status !== "VALID" && validation.status !== "VALIDATED") {
    throw new ApiError(400, "Payment could not be validated");
  }
  if (validation.tran_id !== tranId) {
    throw new ApiError(400, "Transaction ID mismatch");
  }
  if (Number(validation.amount) < order.totalAmount) {
    throw new ApiError(400, "Paid amount does not match order total");
  }

  const payment = await recordPayment({
    orderId: order._id!,
    batchId: order.batchId,
    tranId,
    valId,
    amount: Number(validation.amount),
    currency: "BDT",
    status: "VALID",
    cardType: validation.card_type,
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });

  const updatedOrder = await confirmOrderPayment(order._id!);
  return { order: updatedOrder, payment };
}

export async function processFailedPayment(tranId: string) {
  const order = await getOrderByTranId(tranId);

  await recordPayment({
    orderId: order._id!,
    batchId: order.batchId,
    tranId,
    amount: order.totalAmount,
    currency: "BDT",
    status: "FAILED",
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });

  await markOrderPaymentFailed(order._id!);
  return order;
}

export async function processCancelledPayment(tranId: string) {
  const order = await getOrderByTranId(tranId);

  await recordPayment({
    orderId: order._id!,
    batchId: order.batchId,
    tranId,
    amount: order.totalAmount,
    currency: "BDT",
    status: "CANCELLED",
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });

  await markOrderPaymentCancelled(order._id!);
  return order;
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
  // payments only store cropName (not cropId), so join crops by name to get category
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
