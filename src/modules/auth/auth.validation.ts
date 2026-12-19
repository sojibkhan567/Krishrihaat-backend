// src/modules/auth/auth.validation.ts
import { z } from "zod";

const emptyToUndefined = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

export const registerSchema = z
  .object({
    name: z.string().min(2, "Name is too short").max(80),
    email: z.string().email("Enter a valid email"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(100),
    role: z.enum(["buyer", "operator"]),
    phone: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .regex(/^01[3-9]\d{8}$/, "Enter a valid Bangladeshi phone number")
        .optional(),
    ),
    farmName: z.preprocess(
      emptyToUndefined,
      z.string().min(2).max(100).optional(),
    ),
    district: z.preprocess(
      emptyToUndefined,
      z.string().min(2).max(60).optional(),
    ),
  })
  .superRefine((data, ctx) => {
    if (data.role === "operator") {
      if (!data.farmName) {
        ctx.addIssue({
          code: "custom",
          path: ["farmName"],
          message: "Farm/group name is required for operators",
        });
      }
      if (!data.district) {
        ctx.addIssue({
          code: "custom",
          path: ["district"],
          message: "District is required for operators",
        });
      }
    }
  });

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
