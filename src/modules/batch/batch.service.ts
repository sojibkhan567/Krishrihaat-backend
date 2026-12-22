// src/modules/batch/batch.service.ts
import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";
import { ApiError } from "../../common/ApiError.js";
import {
  uploadBufferToCloudinary,
  deleteCloudinaryImage,
} from "../../lib/cloudinary-upload.js";
import type { Batch, BatchStatus } from "./batch.types.js";
import type {
  CreateBatchInput,
  UpdateBatchInput,
  BatchQuery,
} from "./batch.validation.js";

const batches = () => db.collection<Batch>("batches");
const crops = () => db.collection("crops");
const orders = () => db.collection("orders");

export async function ensureBatchIndexes() {
  await batches().createIndex({ status: 1 });
  await batches().createIndex({ operatorId: 1 });
  await batches().createIndex({ district: 1 });
  await batches().createIndex({ category: 1 });
}

export async function createBatch(
  operator: { id: string; name: string; email: string; farmName: string },
  input: CreateBatchInput,
  file?: Express.Multer.File,
) {
  if (!ObjectId.isValid(input.cropId)) throw new ApiError(400, "Invalid crop");
  const crop = await crops().findOne({ _id: new ObjectId(input.cropId) });
  if (!crop || !crop.isActive)
    throw new ApiError(400, "Selected crop is not available");
  if (!file) throw new ApiError(400, "Batch image is required");

  const { url, publicId } = await uploadBufferToCloudinary(
    file.buffer,
    "krishihaat/batches",
  );
  const now = new Date();

  const batch: Batch = {
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    title: input.title,
    description: input.description,
    image: url,
    imagePublicId: publicId,
    district: input.district,
    harvestDate: input.harvestDate,
    totalKg: input.totalKg,
    availableKg: input.totalKg,
    pricePerKg: input.pricePerKg,
    minOrderKg: input.minOrderKg,
    deliveryCharge: input.deliveryCharge,
    status: "open",
    operatorId: new ObjectId(operator.id),
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName,
    createdAt: now,
    updatedAt: now,
  };

  const result = await batches().insertOne(batch);
  return { ...batch, _id: result.insertedId };
}

export async function listBatches(query: BatchQuery, operatorId?: string) {
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.district) filter.district = query.district;
  if (query.category) filter.category = query.category;
  if (query.cropId && ObjectId.isValid(query.cropId))
    filter.cropId = new ObjectId(query.cropId);
  if (query.mine && operatorId) filter.operatorId = new ObjectId(operatorId);

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    batches()
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .toArray(),
    batches().countDocuments(filter),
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

export async function getBatchById(id: string) {
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid batch id");
  const batch = await batches().findOne({ _id: new ObjectId(id) });
  if (!batch) throw new ApiError(404, "Batch not found");
  return batch;
}

async function assertOwnership(batchId: string, operatorId: string) {
  const batch = await getBatchById(batchId);
  if (batch.operatorId.toString() !== operatorId)
    throw new ApiError(403, "You don't own this batch");
  return batch;
}

export async function updateBatch(
  batchId: string,
  operatorId: string,
  input: UpdateBatchInput,
  file?: Express.Multer.File,
) {
  const batch = await assertOwnership(batchId, operatorId);
  if (batch.status !== "open")
    throw new ApiError(400, "Only open batches can be edited");

  const soldKg = batch.totalKg - batch.availableKg;
  const update: Partial<Batch> = {
    ...input,
    updatedAt: new Date(),
  } as Partial<Batch>;

  if (input.totalKg !== undefined) {
    if (input.totalKg < soldKg)
      throw new ApiError(
        400,
        `Total kg can't be less than the ${soldKg}kg already sold`,
      );
    update.availableKg = input.totalKg - soldKg;
  }

  if (input.cropId) {
    if (!ObjectId.isValid(input.cropId))
      throw new ApiError(400, "Invalid crop");
    const crop = await crops().findOne({ _id: new ObjectId(input.cropId) });
    if (!crop || !crop.isActive)
      throw new ApiError(400, "Selected crop is not available");
    update.cropId = crop._id;
    update.cropName = crop.name;
    update.category = crop.category; // keep category in sync if the crop changes
  }

  if (file) {
    const { url, publicId } = await uploadBufferToCloudinary(
      file.buffer,
      "krishihaat/batches",
    );
    update.image = url;
    update.imagePublicId = publicId;
    if (batch.imagePublicId)
      await deleteCloudinaryImage(batch.imagePublicId).catch(() => null);
  }

  await batches().updateOne({ _id: batch._id }, { $set: update });
  return batches().findOne({ _id: batch._id });
}

export async function deleteBatch(batchId: string, operatorId: string) {
  const batch = await assertOwnership(batchId, operatorId);
  const confirmedCount = await orders().countDocuments({
    batchId: batch._id,
    status: { $in: ["confirmed", "dispatched", "delivered"] },
  });
  if (confirmedCount > 0)
    throw new ApiError(
      400,
      "Can't delete a batch that already has confirmed orders",
    );

  await batches().deleteOne({ _id: batch._id });
  if (batch.imagePublicId)
    await deleteCloudinaryImage(batch.imagePublicId).catch(() => null);
  return batch;
}

async function transitionStatus(
  batchId: string,
  operatorId: string,
  from: BatchStatus,
  to: BatchStatus,
) {
  const batch = await assertOwnership(batchId, operatorId);
  if (batch.status !== from)
    throw new ApiError(400, `Batch must be '${from}' to mark it '${to}'`);

  await batches().updateOne(
    { _id: batch._id },
    { $set: { status: to, updatedAt: new Date() } },
  );

  if (to === "dispatched") {
    await orders().updateMany(
      { batchId: batch._id, status: "confirmed" },
      { $set: { status: "dispatched", updatedAt: new Date() } },
    );
  }
  if (to === "delivered") {
    await orders().updateMany(
      { batchId: batch._id, status: { $in: ["confirmed", "dispatched"] } },
      { $set: { status: "delivered", updatedAt: new Date() } },
    );
  }

  return batches().findOne({ _id: batch._id });
}

export const markDispatched = (batchId: string, operatorId: string) =>
  transitionStatus(batchId, operatorId, "open", "dispatched");
export const markDelivered = (batchId: string, operatorId: string) =>
  transitionStatus(batchId, operatorId, "dispatched", "delivered");

export async function cancelBatch(batchId: string, operatorId: string) {
  const batch = await assertOwnership(batchId, operatorId);
  if (batch.status !== "open" && batch.status !== "dispatched") {
    throw new ApiError(400, "Only open or dispatched batches can be cancelled");
  }
  await batches().updateOne(
    { _id: batch._id },
    { $set: { status: "cancelled", updatedAt: new Date() } },
  );
  //await cancelOrdersForBatch(batch._id);
  return batches().findOne({ _id: batch._id });
}

export async function getBatchOrdersSummary(
  batchId: string,
  operatorId: string,
) {
  await assertOwnership(batchId, operatorId);
  const [summary] = await orders()
    .aggregate([
      {
        $match: {
          batchId: new ObjectId(batchId),
          status: { $ne: "cancelled" },
        },
      },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalKgSold: { $sum: "$kg" },
          revenue: { $sum: "$totalAmount" },
        },
      },
    ])
    .toArray();
  return summary ?? { totalOrders: 0, totalKgSold: 0, revenue: 0 };
}
