// src/modules/payment/payment.controller.ts
import type { Request, Response, NextFunction } from "express";
import type { AuthedRequest } from "../../middlewares/requireAuth.js";
import { sendSuccess } from "../../common/ApiResponse.js";
import { ApiError } from "../../common/ApiError.js";
import { stripe } from "../../lib/stripe.js";
import { env } from "../../config/env.js";
import * as paymentService from "./payment.service.js";

// Rule 1: order creation + Stripe Checkout Session creation, in one request.
export async function createOrderCheckoutHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const { order, checkoutUrl } =
      await paymentService.placeOrderAndCreateCheckout(
        { id: user.id, name: user.name, email: user.email, phone: user.phone },
        req.body,
      );
    return sendSuccess(
      res,
      { order, checkoutUrl },
      "Order placed — redirecting to payment",
      201,
    );
  } catch (err) {
    next(err);
  }
}

// Called by the frontend's /payment/result page immediately after Stripe redirects back —
// gives instant feedback without waiting on the webhook.
export async function verifySessionHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const result = await paymentService.confirmFromStripeSession(
      req.params.sessionId,
    );
    if (!result.order) throw new ApiError(404, "Order not found");
    if (result.order.buyerId.toString() !== user.id)
      throw new ApiError(403, "This session doesn't belong to you");
    return sendSuccess(res, result, "Payment status checked");
  } catch (err) {
    next(err);
  }
}

// Stripe webhook — the authoritative confirmation path, works even if the
// buyer closes the tab before the success redirect fires.
export async function stripeWebhookHandler(req: Request, res: Response) {
  const signature = req.headers["stripe-signature"];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature as string,
      env.stripeWebhookSecret,
    );
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err);
    return res.status(400).send(`Webhook Error: ${(err as Error).message}`);
  }

  try {
    await paymentService.handleStripeWebhookEvent(event);
  } catch (err) {
    console.error("Stripe webhook handling error:", err);
  }

  return res.status(200).json({ received: true });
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
