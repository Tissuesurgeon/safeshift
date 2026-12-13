import { beforeEach, describe, expect, it, vi } from 'vitest';

const mem = new Map<string, unknown>();
vi.mock('../src/lib/kvs', () => ({
  keys: { llmHealth: 'llm:health' },
  store: { get: async (k: string) => mem.get(k), set: async (k: string, v: unknown) => void mem.set(k, v) },
}));
const chat = vi.fn();
vi.mock('@forge/llm', () => ({
  chat: (...a: unknown[]) => chat(...a),
  list: async () => ({ models: [{ model: 'claude-haiku-5-5', class: 'haiku', status: 'active' }] }),
}));

const { chatJson, llmAvailable } = await import('../src/lib/llm');
const args = { system: 's', user: 'u', tag: 't', validate: (x: unknown) => (x && typeof x === 'object' ? x : null) };
const reply = (text: string) => ({ choices: [{ message: { content: text } }], usage: {} });

describe('chatJson health', () => {
  beforeEach(() => {
    mem.clear();
    chat.mockReset();
  });

  it('a reply without JSON falls back for that call only (AI stays on)', async () => {
    chat.mockResolvedValueOnce(reply('Sorry, I cannot help with that.'));
    expect(await chatJson(args)).toEqual({ ok: false, reason: 'invalid' });
    expect(await llmAvailable()).toBe(true);
  });

  it('a platform error backs off', async () => {
    chat.mockRejectedValueOnce(new Error('503 service unavailable'));
    expect((await chatJson(args)).ok).toBe(false);
    expect(await llmAvailable()).toBe(false);
  });

  it('a good reply parses', async () => {
    chat.mockResolvedValueOnce(reply('Here: {"a":1}'));
    expect(await chatJson(args)).toMatchObject({ ok: true, data: { a: 1 } });
  });
});
