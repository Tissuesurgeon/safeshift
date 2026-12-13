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

describe('budget', () => {
  it('leaves room for reasoning', async () => {
    const { budget } = await import('../src/lib/llm');
    expect(budget(400)).toBe(4096);
    expect(budget(1200)).toBe(4800);
    chat.mockResolvedValueOnce(reply('{"a":1}'));
    await chatJson({ ...args, maxTokens: 600 });
    expect(chat.mock.calls.at(-1)?.[0]).toMatchObject({ max_completion_tokens: 4096 });
  });
});

describe('pickModel', () => {
  it('keeps the haiku and sonnet picks apart', async () => {
    vi.resetModules();
    vi.doMock('@forge/llm', () => ({
      chat: vi.fn(),
      list: async () => ({ models: [
        { model: 'claude-haiku-5-5', class: 'haiku', status: 'active' },
        { model: 'claude-sonnet-5-5', class: 'sonnet', status: 'active' },
      ] }),
    }));
    const { pickModel } = await import('../src/lib/llm');
    expect(await pickModel('haiku')).toBe('claude-haiku-5-5');
    expect(await pickModel('sonnet')).toBe('claude-sonnet-5-5');
  });
});
