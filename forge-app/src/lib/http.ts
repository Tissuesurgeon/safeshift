/** Shared response handling for Atlassian REST calls: 429/503 retry with backoff, typed errors. */
import { HttpError, type Product } from './errors';

interface Res {
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Runs `doFetch`, retrying up to 2 times on 429/503 (honours Retry-After, capped at 4 s). */
export async function fetchJson<T>(product: Product, path: string, doFetch: () => Promise<Res>): Promise<T> {
  let res = await doFetch();
  for (let attempt = 1; attempt <= 2 && (res.status === 429 || res.status === 503); attempt++) {
    const after = Number(res.headers.get('Retry-After'));
    const wait = Math.min(4000, Number.isFinite(after) && after > 0 ? after * 1000 : 500 * 2 ** attempt) + Math.floor(Math.random() * 200);
    console.warn(`[safeshift] ${product} ${res.status} on ${path}, retry ${attempt} in ${wait} ms`);
    await sleep(wait);
    res = await doFetch();
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new HttpError(res.status, path, text.slice(0, 500), product);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
