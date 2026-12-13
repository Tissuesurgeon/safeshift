/**
 * Forge LLMs (Claude on Atlassian infrastructure). Always behind a deterministic fallback.
 * - Model chosen at runtime with list(): newest active "sonnet", else "haiku". Never a hard-coded id.
 * - No temperature/top_p (some models reject them).
 * - Logs token usage and timings only, never prompt text.
 */
import { chat, list } from '@forge/llm';
import { keys, store } from './kvs';

/** Cached pick per preference (one shared slot made every call use whichever class was picked first). */
const cachedModel = new Map<string, { id: string; at: number }>();
const HEALTH_TTL_MS = 5 * 60 * 1000;

export type LlmResult<T> = { ok: true; data: T; model: string; ms: number } | { ok: false; reason: string };

function rank(id: string): number {
  // Prefer newer versions: extract the numbers in the id (e.g. claude-sonnet-5-5 → 5.5).
  const nums = id.match(/\d+/g)?.map(Number).filter((n) => n < 100) ?? [];
  return (nums[0] ?? 0) * 100 + (nums[1] ?? 0);
}

export async function pickModel(prefer: 'sonnet' | 'haiku' = 'sonnet'): Promise<string | null> {
  const hit = cachedModel.get(prefer);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.id;
  const res = await list();
  const active = (res.models ?? []).filter((m) => m.status === 'active');
  const order = prefer === 'sonnet' ? ['sonnet', 'haiku'] : ['haiku', 'sonnet'];
  for (const cls of order) {
    const ms = active.filter((m) => m.class === cls).sort((a, b) => rank(b.model) - rank(a.model));
    if (ms[0]) {
      cachedModel.set(prefer, { id: ms[0].model, at: Date.now() });
      return ms[0].model;
    }
  }
  return null;
}

interface Health {
  failedAt?: number;
  reason?: string;
  disabled?: boolean;
}

export async function llmAvailable(): Promise<boolean> {
  try {
    const h = await store.get<Health>(keys.llmHealth);
    if (h?.disabled) return false;
    if (h?.failedAt && Date.now() - h.failedAt < HEALTH_TTL_MS) return false;
    return true;
  } catch {
    return true;
  }
}

async function markFailed(reason: string) {
  try {
    const h = (await store.get<Health>(keys.llmHealth)) ?? {};
    await store.set(keys.llmHealth, { ...h, failedAt: Date.now(), reason });
  } catch {
    /* ignore */
  }
}

async function markOk() {
  try {
    const h = await store.get<Health>(keys.llmHealth);
    if (h?.failedAt) await store.set(keys.llmHealth, { ...h, failedAt: undefined, reason: undefined });
  } catch {
    /* ignore */
  }
}

/** Output ceiling for a call: room for reasoning plus the answer. */
export const budget = (answerTokens = 1200) => Math.max(4096, answerTokens * 4);

/** Extracts the first balanced JSON object/array from a model reply. */
export function extractJson(text: string): unknown {
  const start = text.search(/[[{]/);
  if (start < 0) throw new Error('no json');
  const open = text[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === open) depth++;
    else if (c === close) {
      depth--;
      if (depth === 0) return JSON.parse(text.slice(start, i + 1));
    }
  }
  throw new Error('unbalanced json');
}

function contentText(c: unknown): string {
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map((p) => (p && typeof p === 'object' && 'text' in p ? String((p as { text: string }).text) : '')).join('');
  return '';
}

export async function chatJson<T>(args: {
  system: string;
  user: string;
  validate: (x: unknown) => T | null;
  maxTokens?: number;
  timeoutMs?: number;
  prefer?: 'sonnet' | 'haiku';
  tag: string;
}): Promise<LlmResult<T>> {
  if (!(await llmAvailable())) return { ok: false, reason: 'unavailable' };
  const t0 = Date.now();
  try {
    const model = await pickModel(args.prefer ?? 'sonnet');
    if (!model) {
      await markFailed('no model');
      return { ok: false, reason: 'no model' };
    }
    const call = chat({
      model,
      // Newer models spend output tokens on reasoning before the visible answer. A ceiling sized for the
      // answer alone ended in finish=max_tokens with no text, so allow headroom (billing is by tokens used).
      max_completion_tokens: budget(args.maxTokens),
      messages: [
        { role: 'system', content: args.system },
        { role: 'user', content: args.user },
      ],
    });
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), args.timeoutMs ?? 20000));
    const res = await Promise.race([call, timeout]);
    const text = contentText(res.choices?.[0]?.message?.content);
    let parsed: unknown;
    try {
      parsed = extractJson(text);
    } catch (e) {
      // A malformed reply is this call's problem, not an outage: fall back here, keep AI on elsewhere.
      console.warn(`[safeshift] llm ${args.tag} model=${model} ms=${Date.now() - t0} unusable reply: ${e instanceof Error ? e.message.slice(0, 60) : 'parse'} out=${res.usage?.output_tokens ?? '?'} max=${budget(args.maxTokens)} finish=${String((res.choices?.[0] as { finish_reason?: unknown } | undefined)?.finish_reason ?? '?')} chars=${text.length}`);
      return { ok: false, reason: 'invalid' };
    }
    const data = args.validate(parsed);
    const ms = Date.now() - t0;
    console.log(
      `[safeshift] llm ${args.tag} model=${model} ms=${ms} in=${res.usage?.input_tokens ?? '?'} out=${res.usage?.output_tokens ?? '?'} valid=${data !== null}`,
    );
    if (data === null) return { ok: false, reason: 'invalid' };
    await markOk();
    return { ok: true, data, model, ms };
  } catch (e) {
    const reason = e instanceof Error ? e.message.slice(0, 120) : 'error';
    console.warn(`[safeshift] llm ${args.tag} failed after ${Date.now() - t0} ms: ${reason}`);
    if (reason !== 'timeout') await markFailed(reason);
    return { ok: false, reason };
  }
}

/* tiny validators */
export const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
export const str = (x: unknown, max = 2000): string | null => (typeof x === 'string' && x.trim() ? x.trim().slice(0, max) : null);
export const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);
