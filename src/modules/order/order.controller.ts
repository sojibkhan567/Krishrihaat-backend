// src/modules/order/order.controller.ts — trimmed, createOrderHandler removed (moved to payment.controller as createOrderCheckoutHandler)
import type { Response, NextFunction } from "express";
import type { AuthedRequest } from "../../middlewares/requireAuth.js";
import { sendSuccess } from "../../common/ApiResponse.js";
import * as orderService from "./order.service.js";

export async function listMyOrdersHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const result = await orderService.listUserOrders(user.id, req.query as any);
    return sendSuccess(res, result, "Orders fetched successfully");
  } catch (err) {
    next(err);
  }
}

export async function getOrderHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const order = await orderService.getOrderById(req.params.id);
    return sendSuccess(res, { order }, "Order fetched successfully");
  } catch (err) {
    next(err);
  }
}

export async function orderStatusCountsHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const counts = await orderService.getUserOrderStatusCounts(user.id);
    return sendSuccess(res, counts, "Order status counts fetched successfully");
  } catch (err) {
    next(err);
  }
}
