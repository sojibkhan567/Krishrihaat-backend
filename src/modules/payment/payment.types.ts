// src/modules/payment/payment.types.ts
import type { ObjectId } from "mongodb";

export type PaymentResultStatus = "VALID" | "FAILED" | "CANCELLED";

export interface Payment {
  _id?: ObjectId;
  orderId: ObjectId;
  batchId: ObjectId;
  tranId: string;
  valId?: string; // only present for VALID payments
  amount: number;
  currency: "BDT";
  status: PaymentResultStatus;
  cardType?: string;
  buyerEmail: string;
  operatorEmail: string;
  cropName: string;
  createdAt: Date;
}
