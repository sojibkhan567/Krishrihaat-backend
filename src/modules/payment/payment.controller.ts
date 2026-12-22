// src/modules/payment/payment.controller.ts
import type { Request, Response, NextFunction } from "express";
import type { AuthedRequest } from "../../middlewares/requireAuth.js";
import { sendSuccess } from "../../common/ApiResponse.js";
import { env } from "../../config/env.js";
import * as paymentService from "./payment.service.js";

export async function initiatePaymentHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const result = await paymentService.initiatePayment(
      req.body.orderId,
      user.id,
    );
    return sendSuccess(res, result, "Payment session created");
  } catch (err) {
    next(err);
  }
}

// --- SSLCommerz server-to-server / redirect callbacks (public, no auth) ---

export async function successHandler(req: Request, res: Response) {
  try {
    const { tran_id, val_id } = req.body;
    await paymentService.processValidatedPayment(tran_id, val_id);
    return res.redirect(
      302,
      `${env.frontendUrl}/dashboard/user/orders?payment=success&tran_id=${tran_id}`,
    );
  } catch (err) {
    console.error("SSLCommerz success handler error:", err);
    return res.redirect(
      302,
      `${env.frontendUrl}/dashboard/user/orders?payment=error`,
    );
  }
}

export async function failHandler(req: Request, res: Response) {
  try {
    const { tran_id } = req.body;
    await paymentService.processFailedPayment(tran_id);
  } catch (err) {
    console.error("SSLCommerz fail handler error:", err);
  }
  return res.redirect(
    302,
    `${env.frontendUrl}/dashboard/user/orders?payment=failed`,
  );
}

export async function cancelHandler(req: Request, res: Response) {
  try {
    const { tran_id } = req.body;
    await paymentService.processCancelledPayment(tran_id);
  } catch (err) {
    console.error("SSLCommerz cancel handler error:", err);
  }
  return res.redirect(
    302,
    `${env.frontendUrl}/dashboard/user/orders?payment=cancelled`,
  );
}

// IPN is server-to-server — SSLCommerz expects a plain 200 OK, not a redirect.
export async function ipnHandler(req: Request, res: Response) {
  try {
    const { tran_id, val_id, status } = req.body;
    if (status === "VALID" || status === "VALIDATED") {
      await paymentService.processValidatedPayment(tran_id, val_id);
    } else if (status === "FAILED") {
      await paymentService.processFailedPayment(tran_id);
    } else if (status === "CANCELLED") {
      await paymentService.processCancelledPayment(tran_id);
    }
    return res.status(200).json({ received: true });
  } catch (err) {
    console.error("SSLCommerz IPN handler error:", err);
    return res.status(200).json({ received: true }); // still 200 — SSLCommerz retries on non-200
  }
}

export async function myPaymentsHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const items = await paymentService.listUserPayments(user.email);
    return sendSuccess(res, { items }, "Payments fetched successfully");
  } catch (err) {
    next(err);
  }
}

export async function allPaymentsHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const status = req.query.status as any;
    const [items, totalValidRevenue] = await Promise.all([
      paymentService.listAllPayments({ status }),
      paymentService.getTotalValidRevenue(),
    ]);
    return sendSuccess(
      res,
      { items, totalValidRevenue },
      "Transactions fetched successfully",
    );
  } catch (err) {
    next(err);
  }
}
