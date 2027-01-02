// src/modules/order/order.routes.ts
import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { validate } from "../../middlewares/validate.js";
import { createOrderSchema, orderQuerySchema } from "./order.validation.js";
import {
  listMyOrdersHandler,
  getOrderHandler,
  orderStatusCountsHandler,
} from "./order.controller.js";
import { createOrderCheckoutHandler } from "../payment/payment.controller.js";

const router = Router();

router.post(
  "/",
  requireAuth,
  requireRole("buyer"),
  validate(createOrderSchema),
  createOrderCheckoutHandler,
);
router.get(
  "/me",
  requireAuth,
  requireRole("buyer"),
  validate(orderQuerySchema, "query"),
  listMyOrdersHandler,
);
router.get(
  "/me/status-counts",
  requireAuth,
  requireRole("buyer"),
  orderStatusCountsHandler,
);
router.get("/:id", requireAuth, getOrderHandler);

export default router;
