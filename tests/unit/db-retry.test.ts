import { describe, expect, it, vi } from 'vitest';
import { isDroppedConnection, retryOnDroppedConnection } from '@/lib/database/retry';

const dropped = () =>
  Object.assign(new Error('query failed'), { cause: new Error('Connection terminated unexpectedly') });

describe('database read retry', () => {
  it('recognises a dropped connection, including when it is the nested cause', () => {
    expect(isDroppedConnection(dropped())).toBe(true);
    expect(isDroppedConnection(new Error('read ECONNRESET'))).toBe(true);
    expect(isDroppedConnection(new Error('Unique constraint failed'))).toBe(false);
    expect(isDroppedConnection(undefined)).toBe(false);
  });

  it('retries once and returns the second result', async () => {
    const run = vi.fn().mockRejectedValueOnce(dropped()).mockResolvedValueOnce('ok');
    await expect(retryOnDroppedConnection(run, 0)).resolves.toBe('ok');
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('gives up after one retry', async () => {
    const run = vi.fn().mockRejectedValue(dropped());
    await expect(retryOnDroppedConnection(run, 0)).rejects.toThrow();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('does not retry other errors', async () => {
    const run = vi.fn().mockRejectedValue(new Error('Unique constraint failed'));
    await expect(retryOnDroppedConnection(run, 0)).rejects.toThrow('Unique constraint');
    expect(run).toHaveBeenCalledTimes(1);
  });
});
