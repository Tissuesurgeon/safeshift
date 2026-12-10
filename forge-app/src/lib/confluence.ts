/** Confluence REST v2 wrappers. Confluence is optional: every call degrades to `connected: false`. */
import api, { route } from '@forge/api';
import { HttpError } from './errors';
import type { Who } from './jira';

type Route = ReturnType<typeof route>;

async function confFetch<T>(r: Route, init: { method?: string; body?: unknown } = {}, who: Who = {}): Promise<T> {
  const c = who.asApp ? api.asApp() : api.asUser();
  const res = await c.requestConfluence(r, {
    method: init.method ?? 'GET',
    headers: { Accept: 'application/json', ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new HttpError(res.status, String(r.value).split('?')[0], text.slice(0, 500));
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export interface Space {
  id: string;
  key: string;
  name: string;
  type?: string;
}

export async function listSpaces(who: Who = {}): Promise<{ connected: boolean; spaces: Space[] }> {
  try {
    const r = await confFetch<{ results: Space[] }>(route`/wiki/api/v2/spaces?limit=100&status=current`, {}, who);
    return { connected: true, spaces: (r.results ?? []).filter((s) => s.type !== 'personal') };
  } catch (e) {
    console.warn('[safeshift] confluence spaces unavailable', e instanceof HttpError ? e.status : 'error');
    return { connected: false, spaces: [] };
  }
}

export interface PageRef {
  id: string;
  title: string;
  version?: { number: number };
  _links?: { webui?: string; base?: string };
}

export async function findPage(spaceId: string, title: string, who: Who = {}): Promise<PageRef | undefined> {
  const r = await confFetch<{ results: PageRef[] }>(
    route`/wiki/api/v2/pages?space-id=${spaceId}&title=${title}&status=current&limit=1`,
    {},
    who,
  );
  return r.results?.[0];
}

export async function getPage(id: string, who: Who = {}): Promise<PageRef> {
  return confFetch<PageRef>(route`/wiki/api/v2/pages/${id}`, {}, who);
}

export async function createPage(
  p: { spaceId: string; title: string; parentId?: string; storage: string },
  who: Who = {},
): Promise<PageRef> {
  return confFetch<PageRef>(
    route`/wiki/api/v2/pages`,
    {
      method: 'POST',
      body: {
        spaceId: p.spaceId,
        status: 'current',
        title: p.title,
        ...(p.parentId ? { parentId: p.parentId } : {}),
        body: { representation: 'storage', value: p.storage },
      },
    },
    who,
  );
}

export async function updatePage(
  p: { id: string; title: string; version: number; storage: string },
  who: Who = {},
): Promise<PageRef> {
  return confFetch<PageRef>(
    route`/wiki/api/v2/pages/${p.id}`,
    {
      method: 'PUT',
      body: {
        id: p.id,
        status: 'current',
        title: p.title,
        body: { representation: 'storage', value: p.storage },
        version: { number: p.version, message: 'Updated by SafeShift' },
      },
    },
    who,
  );
}

export async function addFooterComment(pageId: string, storage: string, who: Who = {}): Promise<void> {
  await confFetch(
    route`/wiki/api/v2/footer-comments`,
    { method: 'POST', body: { pageId, body: { representation: 'storage', value: storage } } },
    who,
  );
}

export function pageUrl(siteUrl: string, p: PageRef): string {
  const webui = p._links?.webui;
  if (webui) return `${p._links?.base ?? `${siteUrl}/wiki`}${webui}`;
  return `${siteUrl}/wiki/pages/viewpage.action?pageId=${p.id}`;
}
