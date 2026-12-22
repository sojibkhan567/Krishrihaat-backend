// src/modules/order/order.controller.ts
import type { Response, NextFunction } from "express";
import type { AuthedRequest } from "../../middlewares/requireAuth.js";
import { sendSuccess } from "../../common/ApiResponse.js";
import * as orderService from "./order.service.js";

export async function createOrderHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const order = await orderService.createOrder(
      { id: user.id, name: user.name, email: user.email, phone: user.phone },
      req.body,
    );
    return sendSuccess(
      res,
      { order },
      "Order created — proceed to payment",
      201,
    );
  } catch (err) {
    next(err);
  }
}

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
