import { z } from "zod";
import { cropCategories } from "./crop.types.js";

const toBoolean = (val: unknown) => {
  if (typeof val === "boolean") return val;
  if (val === "true") return true;
  if (val === "false") return false;
  return val;
};

export const createCropSchema = z.object({
  name: z.string().min(2, "Name is too short").max(80),
  category: z.enum(cropCategories, { message: "Invalid category" }),
  season: z.string().min(2).max(60),
  description: z.string().min(2).max(300),
  isActive: z.preprocess(toBoolean, z.boolean()).optional().default(true),
});

export const updateCropSchema = createCropSchema.partial();

export const cropQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  category: z.enum(cropCategories).optional(),
  isActive: z.preprocess(toBoolean, z.boolean()).optional(),
  search: z.string().optional(),
});

export const toggleStatusSchema = z.object({
  isActive: z.preprocess(toBoolean, z.boolean()),
});

export type CreateCropInput = z.infer<typeof createCropSchema>;
export type UpdateCropInput = z.infer<typeof updateCropSchema>;
export type CropQuery = z.infer<typeof cropQuerySchema>;
