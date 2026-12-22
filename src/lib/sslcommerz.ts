// src/lib/sslcommerz.ts
import SSLCommerzPayment from "sslcommerz-lts";
import { env } from "../config/env.js";

const sslcz = new SSLCommerzPayment(
  env.sslcommerzStoreId,
  env.sslcommerzStorePassword,
  env.sslcommerzIsLive,
);

export interface InitPaymentInput {
  tranId: string;
  totalAmount: number;
  cusName: string;
  cusEmail: string;
  cusPhone: string;
  cusAddress: string;
  cusCity: string;
  productName: string;
}

export function initiateSslcommerzPayment(input: InitPaymentInput) {
  const data = {
    total_amount: input.totalAmount,
    currency: "BDT",
    tran_id: input.tranId,
    success_url: `${env.authUrl}/api/v1/payments/success`,
    fail_url: `${env.authUrl}/api/v1/payments/fail`,
    cancel_url: `${env.authUrl}/api/v1/payments/cancel`,
    ipn_url: `${env.authUrl}/api/v1/payments/ipn`,
    shipping_method: "Courier",
    product_name: input.productName,
    product_category: "Agriculture",
    product_profile: "general",
    cus_name: input.cusName,
    cus_email: input.cusEmail,
    cus_add1: input.cusAddress,
    cus_add2: input.cusAddress,
    cus_city: input.cusCity,
    cus_state: input.cusCity,
    cus_postcode: "1000",
    cus_country: "Bangladesh",
    cus_phone: input.cusPhone,
    cus_fax: input.cusPhone,
    ship_name: input.cusName,
    ship_add1: input.cusAddress,
    ship_add2: input.cusAddress,
    ship_city: input.cusCity,
    ship_state: input.cusCity,
    ship_postcode: "1000",
    ship_country: "Bangladesh",
  };

  return sslcz.init(data) as Promise<{
    status: string;
    GatewayPageURL?: string;
    failedreason?: string;
  }>;
}

export function validateSslcommerzPayment(valId: string) {
  return sslcz.validate({ val_id: valId }) as Promise<{
    status: string;
    tran_id: string;
    val_id: string;
    amount: string;
    currency: string;
    card_type?: string;
  }>;
}
