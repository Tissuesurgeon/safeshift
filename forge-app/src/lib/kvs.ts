/** Typed helpers over Forge KVS (@forge/kvs, scope storage:app). */
import { kvs, WhereConditions } from '@forge/kvs';

export const store = {
  get: <T>(key: string) => kvs.get<T>(key),
  set: <T>(key: string, value: T) => kvs.set<T>(key, value),
  del: (key: string) => kvs.delete(key),
  /** All values whose key starts with `prefix` (paginated). */
  async list<T>(prefix: string, max = 500): Promise<{ key: string; value: T }[]> {
    const out: { key: string; value: T }[] = [];
    let cursor: string | undefined;
    do {
      let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
      if (cursor) q = q.cursor(cursor);
      const page = await q.getMany<T>();
      out.push(...page.results.map((r) => ({ key: r.key, value: r.value })));
      cursor = page.nextCursor;
    } while (cursor && out.length < max);
    return out;
  },
};

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const keys = {
  config: 'config',
  job: (id: string) => `job:${id}`,
  pattern: (id: string) => `pattern:${id}`,
  handoverDraft: (ward: string, date: string) => `handover:${slug(ward)}:${date}:draft`,
  handover: (ward: string, date: string) => `handover:${slug(ward)}:${date}`,
  read: (ward: string, date: string, accountId: string) => `read:${slug(ward)}:${date}:${accountId}`,
  readPrefix: (ward: string, date: string) => `read:${slug(ward)}:${date}:`,
  feedback: (noteKey: string) => `feedback:${noteKey}`,
  llmHealth: 'llm:health',
  lock: (name: string) => `lock:${name}`,
  cache: (name: string) => `cache:${name}`,
};
