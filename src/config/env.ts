import 'server-only';
import { z } from 'zod';

/**
 * Server-side environment, validated lazily on first use (so `next build` can run in CI without
 * production secrets). Optional integrations are disabled when their variables are absent.
 */
const optional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_ENV: z.enum(['development', 'staging', 'production', 'test']).optional(),
  DATABASE_URL: optional,
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),

  UPSTASH_REDIS_REST_URL: optional,
  UPSTASH_REDIS_REST_TOKEN: optional,
  REDIS_URL: optional, // alternative for local dev / self-hosted Redis

  RAZORPAY_KEY_ID: optional,
  RAZORPAY_KEY_SECRET: optional,
  RAZORPAY_WEBHOOK_SECRET: optional,
  // Set to 'true' ONLY when the domain is proxied through Cloudflare: then CF-Connecting-IP is the visitor IP.
  BEHIND_CLOUDFLARE: optional,
  RAZORPAY_API_BASE: z.string().url().default('https://api.razorpay.com'),

  AUTH_SECRET: optional,
  ADMIN_REQUIRE_MFA: optional,
  ADMIN_SESSION_HOURS: z.coerce.number().int().min(1).max(72).default(12),

  RESEND_API_KEY: optional,
  EMAIL_FROM: optional,
  EMAIL_REPLY_TO: optional,

  WHATSAPP_ACCESS_TOKEN: optional,
  WHATSAPP_PHONE_NUMBER_ID: optional,
  WHATSAPP_TEMPLATE_ENROLLMENT: optional,
  WHATSAPP_TEMPLATE_LANGUAGE: z.string().default('en'),
  WHATSAPP_APP_SECRET: optional,
  WHATSAPP_VERIFY_TOKEN: optional,
  WHATSAPP_GRAPH_VERSION: z.string().default('v21.0'),
  /** Students' WhatsApp group invite links (per plan + optional fallback), shown only after a confirmed payment. */
  WHATSAPP_GROUP_URL: optional,
  WHATSAPP_GROUP_URL_BASIC: optional,
  WHATSAPP_GROUP_URL_PRO: optional,

  CLOUDINARY_CLOUD_NAME: optional,
  CLOUDINARY_API_KEY: optional,
  CLOUDINARY_API_SECRET: optional,
  CLOUDINARY_UPLOAD_FOLDER: z.string().default('artwala'),
  /** Local uploads (development / self-hosting). Not used on Vercel, whose disk is temporary. */
  MEDIA_LOCAL_DIR: z.string().default('storage/uploads'),
  MEDIA_MAX_IMAGE_MB: z.coerce.number().min(1).max(50).default(10),
  MEDIA_MAX_VIDEO_MB: z.coerce.number().min(1).max(2000).default(200),

  COURSE_PROVISIONING_URL: optional,
  COURSE_PROVISIONING_SECRET: optional,

  NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
  SENTRY_DSN: optional,
  CRON_SECRET: optional,

  CACHE_TTL_TESTIMONIALS: z.coerce.number().int().min(1).default(900),
  CACHE_TTL_COURSE: z.coerce.number().int().min(1).default(1800),
  CACHE_TTL_SETTINGS: z.coerce.number().int().min(1).default(600),
  CACHE_TTL_AVAILABILITY: z.coerce.number().int().min(1).default(10),
});

export type Env = z.infer<typeof schema>;
let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid environment variables: ${fields}`);
  }
  const e = parsed.data;
  if (e.NODE_ENV === 'production' && e.AUTH_SECRET && e.AUTH_SECRET.length < 32) {
    throw new Error('AUTH_SECRET must be at least 32 characters in production');
  }
  cached = e;
  return e;
}

export function isProduction() {
  const e = env();
  return (e.APP_ENV ?? e.NODE_ENV) === 'production';
}

export const integrations = {
  razorpay: () => Boolean(env().RAZORPAY_KEY_ID && env().RAZORPAY_KEY_SECRET),
  razorpayWebhook: () => Boolean(env().RAZORPAY_WEBHOOK_SECRET),
  email: () => Boolean(env().RESEND_API_KEY && env().EMAIL_FROM),
  whatsapp: () =>
    Boolean(
      env().WHATSAPP_ACCESS_TOKEN && env().WHATSAPP_PHONE_NUMBER_ID && env().WHATSAPP_TEMPLATE_ENROLLMENT,
    ),
  cloudinary: () =>
    Boolean(env().CLOUDINARY_CLOUD_NAME && env().CLOUDINARY_API_KEY && env().CLOUDINARY_API_SECRET),
  provisioning: () => Boolean(env().COURSE_PROVISIONING_URL && env().COURSE_PROVISIONING_SECRET),
  database: () => Boolean(env().DATABASE_URL),
};

/** AUTH_SECRET is mandatory for anything that signs/encrypts. Dev gets a loud fallback. */
export function authSecret(): string {
  const s = env().AUTH_SECRET;
  if (s) return s;
  if (env().NODE_ENV === 'production') throw new Error('AUTH_SECRET is not set');
  return 'insecure-development-secret-do-not-use-in-production';
}

export function mfaRequired(): boolean {
  const v = env().ADMIN_REQUIRE_MFA;
  if (v === 'false') return false;
  if (v === 'true') return true;
  return isProduction();
}

/** Tests only: re-read process.env on next access. */
export function __resetEnvCache() {
  cached = null;
}
