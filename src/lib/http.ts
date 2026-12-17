import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { ZodError, type ZodType } from 'zod';
import { logger } from '@/lib/logger';
import { DatabaseUnavailableError } from '@/lib/database/prisma';
import { rateLimit, type RateLimitRule } from '@/lib/security/rate-limit';
import { env } from '@/config/env';

/** Errors with a safe, user-facing (Hinglish) message. Anything else becomes a generic 500. */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export const Errors = {
  validation: (
    msg = 'Kuch details sahi nahi hain. Please check karke dobara try karo.',
    details?: Record<string, unknown>,
  ) => new AppError('VALIDATION_ERROR', 422, msg, details),
  notFound: (msg = 'Yeh cheez nahi mili.') => new AppError('NOT_FOUND', 404, msg),
  unauthorized: (msg = 'Please login karo.') => new AppError('UNAUTHORIZED', 401, msg),
  forbidden: (msg = 'Aapko iski permission nahi hai.') => new AppError('FORBIDDEN', 403, msg),
  conflict: (code: string, msg: string) => new AppError(code, 409, msg),
  rateLimited: (retryAfter: number) =>
    new AppError('RATE_LIMITED', 429, 'Bahut zyada requests. Thodi der baad try karo.', { retryAfter }),
  unavailable: (msg = 'Abhi server busy hai. 1–2 minute baad try karo.') =>
    new AppError('SERVICE_UNAVAILABLE', 503, msg),
};

const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Robots-Tag': 'noindex' };

export function ok<T>(data: T, init: { status?: number; headers?: Record<string, string> } = {}) {
  return NextResponse.json(
    { ok: true, data },
    { status: init.status ?? 200, headers: { ...NO_STORE, ...init.headers } },
  );
}

export function fail(err: AppError, requestId: string) {
  const headers: Record<string, string> = { ...NO_STORE, 'X-Request-Id': requestId };
  if (err.code === 'RATE_LIMITED' && err.details?.retryAfter)
    headers['Retry-After'] = String(err.details.retryAfter);
  return NextResponse.json(
    {
      ok: false,
      error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },
      requestId,
    },
    { status: err.status, headers },
  );
}

/**
 * Visitor IP for rate limiting. Behind Cloudflare every request arrives from a Cloudflare address, so we
 * use CF-Connecting-IP — but only when BEHIND_CLOUDFLARE=true, because otherwise anyone could forge that
 * header by calling the origin directly.
 */
export function clientIp(req: Request): string {
  if (env().BEHIND_CLOUDFLARE === 'true') {
    const cf = req.headers.get('cf-connecting-ip')?.trim();
    if (cf && cf.length <= 45) return cf;
  }
  const fwd = req.headers.get('x-forwarded-for');
  return (fwd?.split(',')[0] ?? req.headers.get('x-real-ip') ?? 'unknown').trim();
}

export function requestIdOf(req: Request): string {
  const incoming = req.headers.get('x-request-id');
  return incoming && /^[\w-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
}

/**
 * Same-origin check for state-changing browser requests (CSRF defence in depth, on top of
 * SameSite cookies). Requests without Origin (server-to-server, e.g. webhooks) don't use this.
 */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  const allowed = new URL(env().NEXT_PUBLIC_APP_URL).origin;
  const host = req.headers.get('host');
  if (!origin) throw Errors.forbidden('Invalid request origin.');
  let o: URL;
  try {
    o = new URL(origin);
  } catch {
    throw Errors.forbidden('Invalid request origin.');
  }
  if (o.origin !== allowed && o.host !== host) throw Errors.forbidden('Invalid request origin.');
}

export async function parseJson<T>(req: Request, schema: ZodType<T>, maxBytes = 16_384): Promise<T> {
  const text = await req.text();
  if (text.length > maxBytes) throw Errors.validation('Request bahut badi hai.');
  let raw: unknown;
  try {
    raw = text ? JSON.parse(text) : {};
  } catch {
    throw Errors.validation('Invalid JSON.');
  }
  return schema.parse(raw);
}

export interface HandlerOptions {
  rateLimit?: RateLimitRule;
  sameOrigin?: boolean;
}

type Ctx<P> = { params: Promise<P> };
type Handler<P> = (req: NextRequest, ctx: { requestId: string; params: P; ip: string }) => Promise<Response>;

/** Wraps a route handler: request id, origin check, rate limit, timeout, uniform error responses. */
export function route<P = Record<string, never>>(handler: Handler<P>, opts: HandlerOptions = {}) {
  return async (req: NextRequest, ctx: Ctx<P>): Promise<Response> => {
    const requestId = requestIdOf(req);
    const ip = clientIp(req);
    const started = Date.now();
    try {
      if (opts.sameOrigin) assertSameOrigin(req);
      if (opts.rateLimit) {
        const rl = await rateLimit(opts.rateLimit, ip);
        if (!rl.ok) throw Errors.rateLimited(rl.retryAfter);
      }
      const params = (await ctx?.params) ?? ({} as P);
      const res = await handler(req, { requestId, params, ip });
      res.headers.set('X-Request-Id', requestId);
      const ms = Date.now() - started;
      if (ms > 3000) logger.warn('slow api', { path: req.nextUrl.pathname, ms, requestId });
      return res;
    } catch (err) {
      return toErrorResponse(err, requestId, req.nextUrl.pathname);
    }
  };
}

export function toErrorResponse(err: unknown, requestId: string, path: string) {
  if (err instanceof AppError) return fail(err, requestId);
  if (err instanceof ZodError) {
    const fields = Object.fromEntries(err.issues.map((i) => [i.path.join('.') || '_', i.message]));
    return fail(Errors.validation(undefined, { fields }), requestId);
  }
  if (err instanceof DatabaseUnavailableError || isDbConnectionError(err)) {
    logger.error('database unavailable', { path, requestId, error: err });
    // On a developer's machine, say exactly what's wrong; in production keep the generic message.
    if (process.env.NODE_ENV !== 'production') {
      const msg =
        err instanceof DatabaseUnavailableError
          ? 'Database configured nahi hai: .env file khali hai ya DATABASE_URL missing hai. Run: cp .env.example .env — phir npm run dev restart karo.'
          : 'Database se connect nahi ho paa raha. Run: docker compose up -d (aur .env mein port check karo).';
      return fail(Errors.unavailable(msg), requestId);
    }
    return fail(Errors.unavailable(), requestId);
  }
  logger.error('unhandled api error', { path, requestId, error: err });
  void reportError(err, { path, requestId });
  return fail(new AppError('INTERNAL_ERROR', 500, 'Kuch gadbad ho gayi. Please dobara try karo.'), requestId);
}

function isDbConnectionError(err: unknown) {
  const m = err instanceof Error ? err.message : '';
  return /ECONNREFUSED|connect ETIMEDOUT|Connection terminated|too many clients|P1001|P1002|P2024/i.test(m);
}

async function reportError(err: unknown, extra: Record<string, unknown>) {
  if (!process.env.SENTRY_DSN) return;
  try {
    const Sentry = await import('@sentry/nextjs');
    Sentry.captureException(err, { extra });
  } catch {
    /* ignore */
  }
}

export async function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<never>((_, rej) => {
        t = setTimeout(() => rej(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (t) clearTimeout(t);
  }
}
