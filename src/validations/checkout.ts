import { z } from 'zod';
import { normalizeIndianMobile } from '@/utils/phone';

/** Shared by the browser form (React Hook Form) and the API (server-side is authoritative). */
export const planSchema = z.enum(['BASIC', 'PRO']);

export const enrollmentFormSchema = z.object({
  plan: planSchema,
  name: z
    .string()
    .trim()
    .min(1, 'Apna naam likho.')
    .max(80, 'Naam thoda chhota likho.')
    .regex(/^[\p{L}\p{M} .'-]+$/u, 'Naam mein sirf letters likho.'),
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = normalizeIndianMobile(v);
      if (!n) {
        ctx.addIssue({
          code: 'custom',
          message: 'Sahi 10 digit WhatsApp number daalo (6, 7, 8 ya 9 se shuru).',
        });
        return z.NEVER;
      }
      return n;
    }),
  // Email is no longer asked at checkout (stored as '' for new leads). An old client may still send one.
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(120)
    .refine((v) => v === '' || z.email().safeParse(v).success, { message: 'Sahi email daalo.' })
    .optional()
    .default(''),
  marketingConsent: z.boolean().default(false),
  termsAccepted: z.literal(true, { message: 'Aage badhne ke liye Terms aur Refund Policy accept karo.' }),
});
export type EnrollmentFormInput = z.input<typeof enrollmentFormSchema>;

const utmValue = z.string().trim().max(120).optional();
export const leadRequestSchema = enrollmentFormSchema.extend({
  utm: z
    .object({ source: utmValue, medium: utmValue, campaign: utmValue, content: utmValue, term: utmValue })
    .partial()
    .optional(),
  referrer: z.string().trim().max(300).optional(),
  source: z.string().trim().max(40).optional(),
});

const token = z
  .string()
  .trim()
  .min(20)
  .max(200)
  .regex(/^[\w.-]+$/);
export const checkoutSessionRequestSchema = z.object({ leadToken: token, plan: planSchema });
export const createOrderRequestSchema = z.object({
  checkoutToken: token,
  idempotencyKey: z
    .string()
    .trim()
    .regex(/^[\w-]{16,64}$/),
});
export const verifyRequestSchema = z.object({
  checkoutToken: token,
  razorpay_order_id: z.string().regex(/^order_[A-Za-z0-9]{6,40}$/),
  razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]{6,40}$/),
  razorpay_signature: z.string().regex(/^[a-fA-F0-9]{64}$/),
});
export const failureReportSchema = z.object({
  checkoutToken: token,
  kind: z.enum(['cancelled', 'failed']),
  razorpay_payment_id: z
    .string()
    .regex(/^pay_[A-Za-z0-9]{6,40}$/)
    .optional(),
  code: z.string().max(60).optional(),
});

export const CONSENT_TEXT = {
  marketing: {
    version: 'marketing-v1',
    text: 'Artwala Academy mujhe course updates aur offers ke liye WhatsApp/call kar sakti hai.',
  },
  terms: {
    version: 'terms-v1',
    text: 'Maine Terms & Conditions, Refund Policy aur Privacy Policy padh li hai aur accept karta/karti hoon.',
  },
} as const;
