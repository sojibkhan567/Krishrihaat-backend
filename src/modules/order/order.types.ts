// src/modules/order/order.types.ts
import type { ObjectId } from "mongodb";

export type OrderStatus =
  | "pending_payment"
  | "confirmed"
  | "dispatched"
  | "delivered"
  | "cancelled"
  | "failed";
export type PaymentStatus = "unpaid" | "paid" | "refund_pending";

export interface Order {
  _id?: ObjectId;
  tranId: string; // generated at order creation — the same value passed to SSLCommerz and stored on the matching Payment
  buyerId: ObjectId;
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string;
  batchId: ObjectId;
  batchTitle: string;
  batchImage: string;
  operatorId: ObjectId;
  operatorEmail: string;
  cropId: ObjectId;
  cropName: string;
  kg: number;
  pricePerKg: number;
  deliveryCharge: number;
  totalAmount: number;
  deliveryDistrict: string;
  deliveryAddress: string;
  harvestDate: Date;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: Date;
  updatedAt: Date;
}
