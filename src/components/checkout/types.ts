import type { CheckoutPublicStatus, PlanCode } from '@/types/domain';

export interface CheckoutConfig {
  basicPriceText: string | null;
  proPriceText: string | null;
  proCapacity: number;
  batchLabel: string;
  startDateText: string;
  invoiceLabel: string;
  appLinks: { android: string | null; ios: string | null; web: string | null };
  loginInstructions: string;
}

export interface SessionSummary {
  plan: PlanCode;
  planName: string;
  amountPaise: number;
  amountText: string;
  batchLabel: string;
  startDateText: string;
  name: string;
}

export interface OrderInfo {
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: 'INR';
  reservationExpiresAt: string;
  prefill: { name: string; email: string; contact: string };
  description: string;
}

export interface StatusInfo {
  status: CheckoutPublicStatus;
  message: string;
  enrollment?: {
    enrollmentCode: string;
    plan: PlanCode;
    amountPaise: number;
    startDateText: string;
    invoiceUrl: string | null;
    whatsappGroupUrl?: string | null;
  };
  transactionId?: string;
}
