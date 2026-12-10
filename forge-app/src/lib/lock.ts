/** Best-effort KVS lock with expiry (Forge has no atomic compare-and-set in KVS; this stops double clicks and duplicate events). */
import { AppError } from './errors';
import { keys, store } from './kvs';

export async function withLock<T>(name: string, ttlMs: number, fn: () => Promise<T>, busyMessage?: string): Promise<T> {
  const k = keys.lock(name);
  const held = await store.get<{ until: number }>(k);
  if (held && held.until > Date.now()) {
    throw new AppError('BAD_INPUT', busyMessage ?? 'That is already in progress.', 'Wait a few seconds, then refresh.');
  }
  await store.set(k, { until: Date.now() + ttlMs });
  try {
    return await fn();
  } finally {
    await store.del(k).catch(() => undefined);
  }
}

/** Like withLock but returns null instead of throwing when busy (for triggers and scheduled jobs). */
export async function tryLock<T>(name: string, ttlMs: number, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await withLock(name, ttlMs, fn);
  } catch (e) {
    if (e instanceof AppError && e.code === 'BAD_INPUT') return null;
    throw e;
  }
}
