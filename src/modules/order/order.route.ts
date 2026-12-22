// src/modules/order/order.routes.ts — unchanged
import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { validate } from "../../middlewares/validate.js";
import { createOrderSchema, orderQuerySchema } from "./order.validation.js";
import {
  createOrderHandler,
  listMyOrdersHandler,
  getOrderHandler,
} from "./order.controller.js";

const router = Router();

router.post(
  "/",
  requireAuth,
  requireRole("buyer"),
  validate(createOrderSchema),
  createOrderHandler,
);
router.get(
  "/me",
  requireAuth,
  requireRole("buyer"),
  validate(orderQuerySchema, "query"),
  listMyOrdersHandler,
);
router.get("/:id", requireAuth, getOrderHandler);

export default router;
