/**
 * Neon (and its pooler) can drop a connection that the app still holds, e.g. when the database
 * wakes up or restarts. The next query on that connection then fails with "Connection terminated
 * unexpectedly". Reads are safe to repeat, so they get exactly one retry on a fresh connection.
 * Writes are never retried here: repeating one could apply it twice.
 */
const CONNECTION_DROPPED =
  /connection terminated|econnreset|server closed the connection|connection ended unexpectedly|socket hang up/i;

export function isDroppedConnection(err: unknown): boolean {
  let cur: unknown = err;
  for (let i = 0; i < 5 && cur; i++) {
    const msg = (cur as { message?: unknown }).message;
    if (typeof msg === 'string' && CONNECTION_DROPPED.test(msg)) return true;
    cur = (cur as { cause?: unknown }).cause;
  }
  return false;
}

export async function retryOnDroppedConnection<T>(run: () => Promise<T>, delayMs = 150): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (!isDroppedConnection(err)) throw err;
    await new Promise((r) => setTimeout(r, delayMs));
    return run();
  }
}

/** Prisma operations that only read. */
export const READ_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);
