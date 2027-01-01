// src/modules/order/order.validation.ts
import { z } from "zod";

export const createOrderSchema = z.object({
  batchId: z.string().min(1, "Batch is required"),
  kg: z.coerce.number().positive("Quantity must be positive"),
  deliveryDistrict: z
    .string()
    .min(2, "Please select a delivery district")
    .max(60),
  deliveryAddress: z
    .string()
    .min(5, "Enter a complete delivery address")
    .max(300),
});

export const orderQuerySchema = z.object({
  status: z
    .enum([
      "pending",
      "confirmed",
      "dispatched",
      "delivered",
      "cancelled",
      "failed",
    ])
    .optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type OrderQuery = z.infer<typeof orderQuerySchema>;
