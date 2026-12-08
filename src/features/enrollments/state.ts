import type { CheckoutStatus, OrderStatus, PaymentStatus, ReservationStatus } from '@/types/domain';

/**
 * Explicit, forward-only state machines. Webhooks can arrive late or out of order, so every update
 * goes through `canTransition` and a disallowed move is simply ignored (never a regression such as
 * CAPTURED → FAILED).
 */
const ORDER: Record<OrderStatus, OrderStatus[]> = {
  CREATING: ['CREATED', 'FAILED'],
  CREATED: ['ATTEMPTED', 'PAID', 'NEEDS_REVIEW', 'FAILED', 'EXPIRED'],
  ATTEMPTED: ['PAID', 'NEEDS_REVIEW', 'FAILED', 'EXPIRED'],
  FAILED: ['ATTEMPTED', 'PAID', 'NEEDS_REVIEW'], // a retry on the same Razorpay order can still succeed
  EXPIRED: ['PAID', 'NEEDS_REVIEW'], // late successful payment
  NEEDS_REVIEW: ['PAID'], // admin resolves by confirming (or refunds; order stays NEEDS_REVIEW)
  PAID: [],
};

const PAYMENT: Record<PaymentStatus, PaymentStatus[]> = {
  CREATED: ['AUTHORIZED', 'CAPTURED', 'FAILED'],
  AUTHORIZED: ['CAPTURED', 'FAILED'],
  FAILED: ['AUTHORIZED', 'CAPTURED'], // Razorpay can flip a "failed" payment to captured later
  CAPTURED: ['REFUNDED', 'PARTIALLY_REFUNDED'],
  PARTIALLY_REFUNDED: ['REFUNDED', 'PARTIALLY_REFUNDED'],
  REFUNDED: [],
};

const RESERVATION: Record<ReservationStatus, ReservationStatus[]> = {
  ACTIVE: ['CONVERTED', 'EXPIRED', 'RELEASED'],
  EXPIRED: ['CONVERTED'], // late payment that still fits in the batch
  RELEASED: ['CONVERTED'],
  CONVERTED: [],
};

const CHECKOUT: Record<CheckoutStatus, CheckoutStatus[]> = {
  OPEN: ['ORDER_CREATED', 'COMPLETED', 'EXPIRED', 'FAILED'],
  ORDER_CREATED: ['COMPLETED', 'EXPIRED', 'FAILED', 'ORDER_CREATED'],
  FAILED: ['ORDER_CREATED', 'COMPLETED'],
  EXPIRED: ['COMPLETED'],
  COMPLETED: [],
};

const MACHINES = { order: ORDER, payment: PAYMENT, reservation: RESERVATION, checkout: CHECKOUT } as const;
type Machine = keyof typeof MACHINES;
type StateOf<M extends Machine> = keyof (typeof MACHINES)[M];

export function canTransition<M extends Machine>(machine: M, from: StateOf<M>, to: StateOf<M>): boolean {
  if (from === to) return false;
  const table = MACHINES[machine] as Record<string, string[]>;
  return (table[from as string] ?? []).includes(to as string);
}

/** Maps Razorpay payment.status strings to our enum. */
export function mapRazorpayPaymentStatus(s: string): PaymentStatus | null {
  switch (s) {
    case 'created':
      return 'CREATED';
    case 'authorized':
      return 'AUTHORIZED';
    case 'captured':
      return 'CAPTURED';
    case 'failed':
      return 'FAILED';
    case 'refunded':
      return 'REFUNDED';
    default:
      return null;
  }
}
