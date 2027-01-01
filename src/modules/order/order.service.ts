// src/modules/order/order.service.ts
import { randomUUID } from "crypto";
import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";
import { ApiError } from "../../common/ApiError.js";
import type { Order } from "./order.types.js";
import type { CreateOrderInput, OrderQuery } from "./order.validation.js";

const orders = () => db.collection<Order>("orders");
const batches = () => db.collection("batches");

export async function ensureOrderIndexes() {
  await orders().createIndex({ buyerId: 1 });
  await orders().createIndex({ batchId: 1 });
  await orders().createIndex({ status: 1 });
  await orders().createIndex({ tranId: 1 }, { unique: true });
}

// Rule: buyer pre-orders N kg → server validates batch state, calculates
// totalAmount, saves the order as 'pending'/'unpaid' with a unique tranId.
// (Stripe Checkout session creation happens in the payment module, called
// right after this from the combined order+checkout handler.)
export async function createOrder(
  buyer: { id: string; name: string; email: string; phone?: string },
  input: CreateOrderInput,
) {
  if (!ObjectId.isValid(input.batchId))
    throw new ApiError(400, "Invalid batch");
  const batch = await batches().findOne({ _id: new ObjectId(input.batchId) });
  if (!batch) throw new ApiError(404, "Batch not found");
  if (batch.status !== "open")
    throw new ApiError(400, "This batch is not accepting orders right now");
  if (input.kg < batch.minOrderKg)
    throw new ApiError(400, `Minimum order is ${batch.minOrderKg}kg`);
  if (input.kg > batch.availableKg)
    throw new ApiError(400, `Only ${batch.availableKg}kg left in this batch`);

  const totalAmount = input.kg * batch.pricePerKg + batch.deliveryCharge;
  const now = new Date();

  const order: Order = {
    tranId: `KH-${randomUUID()}`,
    buyerId: new ObjectId(buyer.id),
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    buyerPhone: buyer.phone,
    batchId: batch._id,
    batchTitle: batch.title,
    batchImage: batch.image,
    operatorId: batch.operatorId,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    cropId: batch.cropId,
    cropName: batch.cropName,
    kg: input.kg,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    deliveryDistrict: input.deliveryDistrict,
    deliveryAddress: input.deliveryAddress,
    harvestDate: batch.harvestDate,
    status: "pending",
    paymentStatus: "unpaid",
    createdAt: now,
    updatedAt: now,
  };

  const result = await orders().insertOne(order);
  return { ...order, _id: result.insertedId };
}

export async function listUserOrders(buyerId: string, query: OrderQuery) {
  const filter: Record<string, unknown> = { buyerId: new ObjectId(buyerId) };
  if (query.status) filter.status = query.status;
  if (query.search) {
    filter.$or = [
      { cropName: { $regex: query.search, $options: "i" } },
      { farmName: { $regex: query.search, $options: "i" } },
      { batchTitle: { $regex: query.search, $options: "i" } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    orders()
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .toArray(),
    orders().countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getUserOrderStatusCounts(buyerId: string) {
  const id = new ObjectId(buyerId);
  const results = await orders()
    .aggregate([
      { $match: { buyerId: id } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ])
    .toArray();
  const counts: Record<string, number> = {
    pending: 0,
    confirmed: 0,
    dispatched: 0,
    delivered: 0,
    cancelled: 0,
    failed: 0,
  };
  let all = 0;
  for (const r of results) {
    counts[r._id as string] = r.count;
    all += r.count;
  }
  return { all, ...counts };
}

export async function getOrderById(id: string) {
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid order id");
  const order = await orders().findOne({ _id: new ObjectId(id) });
  if (!order) throw new ApiError(404, "Order not found");
  return order;
}

export async function getOrderByTranId(tranId: string) {
  const order = await orders().findOne({ tranId });
  if (!order) throw new ApiError(404, "Order not found for this transaction");
  return order;
}

export async function assertOrderOwnership(orderId: string, buyerId: string) {
  const order = await getOrderById(orderId);
  if (order.buyerId.toString() !== buyerId)
    throw new ApiError(403, "This order doesn't belong to you");
  if (order.status !== "pending")
    throw new ApiError(400, "This order has already been processed");
  return order;
}

// Called by the payment module once Stripe confirms a paid Checkout session.
export async function confirmOrderPayment(orderId: ObjectId) {
  const order = await orders().findOne({ _id: orderId });
  if (!order) throw new ApiError(404, "Order not found");
  if (order.status !== "pending") return order; // idempotent — prevents double stock decrement

  const batch = await batches().findOne({ _id: order.batchId });
  if (!batch || batch.availableKg < order.kg) {
    await orders().updateOne(
      { _id: order._id },
      { $set: { status: "failed", updatedAt: new Date() } },
    );
    throw new ApiError(409, "This batch sold out before payment completed");
  }

  await batches().updateOne(
    { _id: batch._id },
    {
      $set: {
        availableKg: batch.availableKg - order.kg,
        updatedAt: new Date(),
      },
    },
  );
  await orders().updateOne(
    { _id: order._id },
    {
      $set: {
        status: "confirmed",
        paymentStatus: "paid",
        updatedAt: new Date(),
      },
    },
  );

  return orders().findOne({ _id: order._id });
}

// Called on payment failure or cancellation — both map to 'failed' per spec.
export async function markOrderPaymentFailed(orderId: ObjectId) {
  await orders().updateOne(
    { _id: orderId, status: "pending" },
    { $set: { status: "failed", updatedAt: new Date() } },
  );
}

// Called when an operator cancels a batch — paid orders go to Refund Pending, unpaid ones are just cancelled.
export async function cancelOrdersForBatch(batchId: ObjectId) {
  await orders().updateMany(
    {
      batchId,
      paymentStatus: "paid",
      status: { $in: ["confirmed", "dispatched"] },
    },
    {
      $set: {
        status: "cancelled",
        paymentStatus: "refund_pending",
        updatedAt: new Date(),
      },
    },
  );
  await orders().updateMany(
    { batchId, paymentStatus: "unpaid", status: "pending" },
    { $set: { status: "cancelled", updatedAt: new Date() } },
  );
}

export async function getBatchOrders(batchId: string, operatorId: string) {
  if (!ObjectId.isValid(batchId)) throw new ApiError(400, "Invalid batch id");
  const batch = await batches().findOne({ _id: new ObjectId(batchId) });
  if (!batch) throw new ApiError(404, "Batch not found");
  if (batch.operatorId.toString() !== operatorId)
    throw new ApiError(403, "You don't own this batch");
  return orders()
    .find({ batchId: batch._id, status: { $ne: "cancelled" } })
    .sort({ createdAt: -1 })
    .toArray();
}

// ----- Aggregations (buyer / operator overview dashboards) -----
export async function getUserOverviewStats(buyerId: string) {
  const id = new ObjectId(buyerId);
  const [stats] = await orders()
    .aggregate([
      { $match: { buyerId: id } },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          activeOrders: {
            $sum: {
              $cond: [{ $in: ["$status", ["confirmed", "dispatched"]] }, 1, 0],
            },
          },
          totalKgPurchased: {
            $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$kg", 0] },
          },
          totalSpent: {
            $sum: {
              $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$totalAmount", 0],
            },
          },
        },
      },
    ])
    .toArray();
  return (
    stats ?? {
      totalOrders: 0,
      activeOrders: 0,
      totalKgPurchased: 0,
      totalSpent: 0,
    }
  );
}
