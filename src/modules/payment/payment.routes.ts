// src/modules/payment/payment.routes.ts
import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireRole } from "../../middlewares/requireRole.js";
import {
  verifySessionHandler,
  myPaymentsHandler,
  allPaymentsHandler,
} from "./payment.controller.js";

// Note: POST /webhook is mounted directly in app.ts (needs the raw body, before express.json()).

const router = Router();

router.get(
  "/verify/:sessionId",
  requireAuth,
  requireRole("buyer"),
  verifySessionHandler,
);
router.get("/me", requireAuth, requireRole("buyer"), myPaymentsHandler);
router.get("/", requireAuth, requireRole("admin"), allPaymentsHandler);

export default router;
