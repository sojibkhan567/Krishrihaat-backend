// src/lib/stripe.ts
import Stripe from "stripe";
import { env } from "../config/env.js";

export const stripe = new Stripe(env.stripeSecretKey, {
  apiVersion: "2026-12-16.endive",
});
