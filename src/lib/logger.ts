/**
 * Minimal structured JSON logger. Redacts secrets and personal data by key name, so call sites can
 * pass objects without worrying about leaking tokens, signatures, phone numbers or emails.
 */
type Level = 'debug' | 'info' | 'warn' | 'error';
const REDACT =
  /(secret|token|password|signature|authorization|cookie|otp|totp|phone|email|card|cvv|vpa|upi|key_secret|mfa)/i;

function redact(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[depth]';
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => redact(v, depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACT.test(k) ? '[redacted]' : redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

function write(level: Level, msg: string, meta?: Record<string, unknown>) {
  if (level === 'debug' && process.env.NODE_ENV === 'production') return;
  const line = JSON.stringify({
    level,
    msg,
    time: new Date().toISOString(),
    ...(redact(meta ?? {}) as object),
  });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  // eslint-disable-next-line no-console
  else console.log(line);
}

export const logger = {
  debug: (msg: string, meta?: Record<string, unknown>) => write('debug', msg, meta),
  info: (msg: string, meta?: Record<string, unknown>) => write('info', msg, meta),
  warn: (msg: string, meta?: Record<string, unknown>) => write('warn', msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => write('error', msg, meta),
};
export { redact as redactForLogs };
