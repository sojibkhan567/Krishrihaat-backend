import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth.js";
import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import router from "./routes/index.js";
import { stripeWebhookHandler } from "./modules/payment/payment.controller.js";

export const app = express();

app.use(
  cors({
    origin: env.frontendUrl,
    credentials: true, // required for the cookie to be sent/received cross-origin
  }),
);

// Better Auth handler MUST be mounted before express.json()
app.all("/api/auth/*", toNodeHandler(auth));

// Stripe webhook — raw body required for signature verification, must come
// before express.json() parses the body into an object.
app.post(
  "/api/v1/payments/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhookHandler,
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// App-level auth routes (e.g. /api/v1/auth/me)
app.use("/api/v1", router);

app.get("/health", (_req, res) =>
  res.json({ ok: true, message: "API is healthy." }),
);

app.use(errorHandler);
