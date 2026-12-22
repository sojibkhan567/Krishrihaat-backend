// src/modules/batch/batch.validation.ts
import { z } from "zod";

export const createBatchSchema = z
  .object({
    cropId: z.string().min(1, "Crop is required"),
    title: z.string().min(3).max(120),
    description: z.string().min(10).max(1000),
    district: z.string().min(2).max(60),
    harvestDate: z.coerce
      .date()
      .refine(
        (d) => d.getTime() > Date.now(),
        "Harvest date must be in the future",
      ),
    totalKg: z.coerce.number().positive("Total kg must be positive"),
    pricePerKg: z.coerce.number().positive("Price per kg must be positive"),
    minOrderKg: z.coerce.number().positive("Minimum order must be positive"),
    deliveryCharge: z.coerce
      .number()
      .min(0, "Delivery charge can't be negative"),
  })
  .refine((d) => d.minOrderKg <= d.totalKg, {
    message: "Minimum order can't exceed total kg",
    path: ["minOrderKg"],
  });

export const updateBatchSchema = z.object({
  cropId: z.string().optional(),
  title: z.string().min(3).max(120).optional(),
  description: z.string().min(10).max(1000).optional(),
  district: z.string().min(2).max(60).optional(),
  harvestDate: z.coerce
    .date()
    .refine((d) => d.getTime() > Date.now())
    .optional(),
  totalKg: z.coerce.number().positive().optional(),
  pricePerKg: z.coerce.number().positive().optional(),
  minOrderKg: z.coerce.number().positive().optional(),
  deliveryCharge: z.coerce.number().min(0).optional(),
});

export const batchQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  status: z.enum(["open", "dispatched", "delivered", "cancelled"]).optional(),
  district: z.string().optional(),
  cropId: z.string().optional(),
  category: z.string().optional(),
  mine: z.preprocess((v) => v === "true" || v === true, z.boolean()).optional(),
});

export type CreateBatchInput = z.infer<typeof createBatchSchema>;
export type UpdateBatchInput = z.infer<typeof updateBatchSchema>;
export type BatchQuery = z.infer<typeof batchQuerySchema>;
