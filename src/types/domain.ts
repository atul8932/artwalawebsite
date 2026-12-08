// Plain string unions mirroring the Prisma enums, so pure modules and client components don't import
// the generated Prisma client.
export type PlanCode = 'BASIC' | 'PRO';
export type PriceTier = 'FOUNDING' | 'LAUNCH' | 'REGULAR';
export type BatchStatus = 'DRAFT' | 'OPEN' | 'CLOSED' | 'COMPLETED' | 'CANCELLED';
export type OrderStatus =
  'CREATING' | 'CREATED' | 'ATTEMPTED' | 'PAID' | 'NEEDS_REVIEW' | 'FAILED' | 'EXPIRED';
export type PaymentStatus =
  'CREATED' | 'AUTHORIZED' | 'CAPTURED' | 'FAILED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';
export type ReservationStatus = 'ACTIVE' | 'CONVERTED' | 'EXPIRED' | 'RELEASED';
export type CheckoutStatus = 'OPEN' | 'ORDER_CREATED' | 'COMPLETED' | 'EXPIRED' | 'FAILED';
export type AdminRole = 'OWNER' | 'ADMIN' | 'SUPPORT' | 'VIEWER';

/** Public status of a checkout as seen by the browser. */
export type CheckoutPublicStatus = 'CONFIRMED' | 'PENDING' | 'REVIEW' | 'FAILED' | 'NONE';
