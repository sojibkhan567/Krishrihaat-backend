// src/modules/order/order.types.ts — unchanged from the last version
import type { ObjectId } from "mongodb";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "dispatched"
  | "delivered"
  | "cancelled"
  | "failed";
export type PaymentStatus = "unpaid" | "paid" | "refund_pending";

export interface Order {
  _id?: ObjectId;
  tranId: string;
  buyerId: ObjectId;
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string;
  batchId: ObjectId;
  batchTitle: string;
  batchImage: string;
  operatorId: ObjectId;
  operatorEmail: string;
  farmName: string;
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
