// src/config/env.ts
import dotenv from "dotenv";
dotenv.config();

function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 5000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  mongoUri: required("MONGODB_URI"),
  authSecret: required("BETTER_AUTH_SECRET"),
  authUrl: required("BETTER_AUTH_URL"),
  frontendUrl: required("FRONTEND_URL"),
  cloudinaryCloudName: required("CLOUDINARY_CLOUD_NAME"),
  cloudinaryApiKey: required("CLOUDINARY_API_KEY"),
  cloudinaryApiSecret: required("CLOUDINARY_API_SECRET"),
  sslcommerzStoreId: required("SSLCOMMERZ_STORE_ID"),
  sslcommerzStorePassword: required("SSLCOMMERZ_STORE_PASSWORD"),
  sslcommerzIsLive: process.env.SSLCOMMERZ_IS_LIVE === "true",
  stripeSecretKey: required("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: required("STRIPE_WEBHOOK_SECRET"),
};
