// src/modules/batch/batch.types.ts
import type { ObjectId } from "mongodb";

export type BatchStatus = "open" | "dispatched" | "delivered" | "cancelled";

export interface Batch {
  _id?: ObjectId;
  cropId: ObjectId;
  cropName: string;
  category: string; // copied from the crop at creation time
  title: string;
  description: string;
  image: string;
  imagePublicId: string; // internal — not part of the stated schema, needed for Cloudinary cleanup; never exposed beyond what's already returned
  district: string;
  harvestDate: Date;
  totalKg: number;
  availableKg: number;
  pricePerKg: number;
  minOrderKg: number;
  deliveryCharge: number;
  status: BatchStatus;
  operatorId: ObjectId; // internal — needed for ownership checks; not in the stated schema but required for auth
  operatorName: string;
  operatorEmail: string;
  farmName: string;
  createdAt: Date;
  updatedAt: Date;
}
