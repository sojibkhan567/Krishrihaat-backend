// src/modules/payment/payment.types.ts
import type { ObjectId } from "mongodb";

export type PaymentResultStatus = "VALID" | "FAILED" | "CANCELLED";

export interface Payment {
  _id?: ObjectId;
  orderId: ObjectId;
  batchId: ObjectId;
  tranId: string; // our own order.tranId, passed to Stripe as client_reference_id
  stripeSessionId: string;
  stripePaymentIntentId?: string; // present once Stripe creates a PaymentIntent (i.e. on success)
  amount: number;
  currency: "BDT";
  status: PaymentResultStatus;
  paymentMethod?: string; // e.g. "card"
  buyerEmail: string;
  operatorEmail: string;
  cropName: string;
  createdAt: Date;
}
