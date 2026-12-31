// src/modules/crop/crop.service.ts
import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";
import { ApiError } from "../../common/ApiError.js";
import {
  uploadBufferToCloudinary,
  deleteCloudinaryImage,
} from "../../lib/cloudinary-upload.js";
import type { Crop } from "./crop.types.js";
import type {
  CreateCropInput,
  UpdateCropInput,
  CropQuery,
} from "./crop.validation.js";

const collection = () => db.collection<Crop>("crops");

// Treat search text literally, not as a regular expression.
const escapeRegex = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function ensureCropIndexes() {
  await collection().createIndex({ name: 1 }, { unique: true });
}

export async function createCrop(
  input: CreateCropInput,
  file?: Express.Multer.File,
) {
  const existing = await collection().findOne({ name: input.name });
  if (existing) throw new ApiError(409, "A crop with this name already exists");

  if (!file) throw new ApiError(400, "Crop image is required");

  const { url, publicId } = await uploadBufferToCloudinary(
    file.buffer,
    "krishihaat/crops",
  );

  const now = new Date();
  const crop: Crop = {
    name: input.name,
    category: input.category,
    season: input.season,
    description: input.description,
    isActive: input.isActive ?? true,
    image: url,
    imagePublicId: publicId,
    createdAt: now,
    updatedAt: now,
  };

  const result = await collection().insertOne(crop);
  return { ...crop, _id: result.insertedId };
}

export async function listCrops(query: CropQuery) {
  const filter: Record<string, unknown> = {};
  if (query.category) filter.category = query.category;
  if (query.isActive !== undefined) filter.isActive = query.isActive;
  if (query.search)
    filter.name = { $regex: escapeRegex(query.search), $options: "i" };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    collection()
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .toArray(),
    collection().countDocuments(filter),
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

export async function getCropById(id: string) {
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid crop id");
  const crop = await collection().findOne({ _id: new ObjectId(id) });
  if (!crop) throw new ApiError(404, "Crop not found");
  return crop;
}

export async function updateCrop(
  id: string,
  input: UpdateCropInput,
  file?: Express.Multer.File,
) {
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid crop id");
  const existing = await collection().findOne({ _id: new ObjectId(id) });
  if (!existing) throw new ApiError(404, "Crop not found");

  if (input.name && input.name !== existing.name) {
    const duplicate = await collection().findOne({
      name: input.name,
      _id: { $ne: existing._id },
    });
    if (duplicate)
      throw new ApiError(409, "A crop with this name already exists");
  }

  const update: Partial<Crop> = { ...input, updatedAt: new Date() };

  if (file) {
    const { url, publicId } = await uploadBufferToCloudinary(
      file.buffer,
      "krishihaat/crops",
    );
    update.image = url;
    update.imagePublicId = publicId;
  }

  await collection().updateOne({ _id: existing._id }, { $set: update });

  // Delete the old image only once the new one is saved
  if (file && existing.imagePublicId) {
    await deleteCloudinaryImage(existing.imagePublicId).catch(() => null);
  }
  return collection().findOne({ _id: existing._id });
}

export async function toggleCropStatus(id: string, isActive: boolean) {
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid crop id");
  const result = await collection().findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { isActive, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!result) throw new ApiError(404, "Crop not found");
  return result;
}

export async function deleteCrop(id: string) {
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid crop id");
  const existing = await collection().findOne({ _id: new ObjectId(id) });
  if (!existing) throw new ApiError(404, "Crop not found");

  const inUse = await db
    .collection("batches")
    .countDocuments({ cropId: existing._id }, { limit: 1 });
  if (inUse) {
    throw new ApiError(
      409,
      "This crop has harvest batches. Deactivate it instead.",
    );
  }

  await collection().deleteOne({ _id: existing._id });
  if (existing.imagePublicId) {
    await deleteCloudinaryImage(existing.imagePublicId).catch(() => null);
  }
  return existing;
}
