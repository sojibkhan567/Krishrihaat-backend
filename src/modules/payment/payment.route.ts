// src/modules/payment/payment.routes.ts
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { validate } from "../../middlewares/validate.js";
import {
  initiatePaymentHandler,
  successHandler,
  failHandler,
  cancelHandler,
  ipnHandler,
  myPaymentsHandler,
  allPaymentsHandler,
} from "./payment.controller.js";

const initiateSchema = z.object({ orderId: z.string().min(1) });

const router = Router();

router.post(
  "/initiate",
  requireAuth,
  requireRole("buyer"),
  validate(initiateSchema),
  initiatePaymentHandler,
);

// Public — hit directly by SSLCommerz's servers / the buyer's browser redirect
router.post("/success", successHandler);
router.post("/fail", failHandler);
router.post("/cancel", cancelHandler);
router.post("/ipn", ipnHandler);

router.get("/me", requireAuth, requireRole("buyer"), myPaymentsHandler);
router.get("/", requireAuth, requireRole("admin"), allPaymentsHandler);

export default router;
