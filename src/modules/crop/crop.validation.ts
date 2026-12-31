// src/modules/crop/crop.validation.ts
import { z } from "zod";
import { cropCategories } from "./crop.types.js";

const toBoolean = (val: unknown) => {
  if (val === "true") return true;
  if (val === "false") return false;
  return val;
};

const booleanField = z.preprocess(toBoolean, z.boolean());

// No defaults here, so a partial update can't overwrite stored values.
const cropFields = z.object({
  name: z.string().trim().min(2, "Name is too short").max(80),
  category: z.enum(cropCategories, { message: "Invalid category" }),
  season: z.string().trim().min(2).max(60),
  description: z.string().trim().min(2).max(300),
});

export const createCropSchema = cropFields.extend({
  isActive: booleanField.optional().default(true),
});

export const updateCropSchema = cropFields.partial().extend({
  isActive: booleanField.optional(),
});

export const cropQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  category: z.enum(cropCategories).optional(),
  isActive: booleanField.optional(),
  search: z.string().trim().max(80).optional(),
});

export const toggleStatusSchema = z.object({
  isActive: booleanField,
});

export type CreateCropInput = z.infer<typeof createCropSchema>;
export type UpdateCropInput = z.infer<typeof updateCropSchema>;
export type CropQuery = z.infer<typeof cropQuerySchema>;
