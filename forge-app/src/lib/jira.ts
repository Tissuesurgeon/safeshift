/** Typed wrappers over the Jira Cloud REST API (v3). asUser() for user actions, asApp() for jobs/triggers. */
import api, { route } from '@forge/api';
import { HttpError } from './errors';
import type { SsProps } from '../shared/types';
import type { AdfDoc } from './adf';

export interface Who {
  asApp?: boolean;
}

type Route = ReturnType<typeof route>;

function client(who: Who = {}) {
  return who.asApp ? api.asApp() : api.asUser();
}

export async function jiraFetch<T>(r: Route, init: { method?: string; body?: unknown } = {}, who: Who = {}): Promise<T> {
  const res = await client(who).requestJira(r, {
    method: init.method ?? 'GET',
    headers: { Accept: 'application/json', ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new HttpError(res.status, String(r.value ?? '').split('?')[0], text.slice(0, 500));
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export interface JiraIssue {
  id: string;
  key: string;
  fields: {
    summary?: string;
    description?: unknown;
    labels?: string[];
    created?: string;
    updated?: string;
    resolutiondate?: string | null;
    status?: { name: string; statusCategory?: { key: string } };
    [k: string]: unknown;
  };
  properties?: Record<string, unknown>;
}

/** JQL search via the enhanced endpoint with nextPageToken pagination. Returns issues with the safeshift property. */
export async function searchJql(
  jql: string,
  fields: string[] = ['summary', 'labels', 'status'],
  who: Who = {},
  max = 1000,
): Promise<JiraIssue[]> {
  const out: JiraIssue[] = [];
  let nextPageToken: string | undefined;
  do {
    const page = await jiraFetch<{ issues: JiraIssue[]; nextPageToken?: string; isLast?: boolean }>(
      route`/rest/api/3/search/jql`,
      {
        method: 'POST',
        body: { jql, fields, properties: ['safeshift'], maxResults: 100, ...(nextPageToken ? { nextPageToken } : {}) },
      },
      who,
    );
    out.push(...(page.issues ?? []));
    nextPageToken = page.isLast === false || page.nextPageToken ? page.nextPageToken : undefined;
  } while (nextPageToken && out.length < max);
  return out;
}

export const propsOf = (i: JiraIssue): SsProps | undefined => i.properties?.safeshift as SsProps | undefined;

export async function getProperty(key: string, who: Who = {}): Promise<SsProps | undefined> {
  try {
    const r = await jiraFetch<{ value: SsProps }>(route`/rest/api/3/issue/${key}/properties/safeshift`, {}, who);
    return r?.value;
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) return undefined;
    throw e;
  }
}

export async function setProperty(key: string, value: SsProps, who: Who = {}): Promise<void> {
  await jiraFetch(route`/rest/api/3/issue/${key}/properties/safeshift`, { method: 'PUT', body: value }, who);
}

export async function getIssue(key: string, fields: string[], who: Who = {}): Promise<JiraIssue> {
  return jiraFetch<JiraIssue>(route`/rest/api/3/issue/${key}?fields=${fields.join(',')}&properties=safeshift`, {}, who);
}

export interface NewIssue {
  projectId: string;
  issueTypeId: string;
  summary: string;
  description?: AdfDoc;
  labels: string[];
  props: SsProps;
}

function toUpdate(n: NewIssue) {
  return {
    fields: {
      project: { id: n.projectId },
      issuetype: { id: n.issueTypeId },
      summary: n.summary.slice(0, 250),
      labels: n.labels,
      ...(n.description ? { description: n.description } : {}),
    },
    properties: [{ key: 'safeshift', value: n.props }],
  };
}

export async function createIssue(n: NewIssue, who: Who = {}): Promise<{ id: string; key: string }> {
  return jiraFetch(route`/rest/api/3/issue`, { method: 'POST', body: toUpdate(n) }, who);
}

/** Bulk create (≤ 50 per call). Returns created keys and any per-item errors. */
export async function bulkCreate(
  issues: NewIssue[],
  who: Who = {},
): Promise<{ created: { id: string; key: string }[]; errors: number }> {
  const res = await jiraFetch<{ issues: { id: string; key: string }[]; errors: unknown[] }>(
    route`/rest/api/3/issue/bulk`,
    { method: 'POST', body: { issueUpdates: issues.slice(0, 50).map(toUpdate) } },
    who,
  );
  return { created: res.issues ?? [], errors: (res.errors ?? []).length };
}

export async function deleteIssue(key: string, who: Who = {}): Promise<void> {
  await jiraFetch(route`/rest/api/3/issue/${key}?deleteSubtasks=true`, { method: 'DELETE' }, who);
}

export interface ProjectSummary {
  id: string;
  key: string;
  name: string;
  projectTypeKey?: string;
}

export async function listProjects(who: Who = {}): Promise<ProjectSummary[]> {
  const r = await jiraFetch<{ values: ProjectSummary[] }>(route`/rest/api/3/project/search?maxResults=100&orderBy=name`, {}, who);
  return r.values ?? [];
}

export interface ProjectDetail extends ProjectSummary {
  issueTypes: { id: string; name: string; subtask: boolean; hierarchyLevel?: number }[];
}

export async function getProject(key: string, who: Who = {}): Promise<ProjectDetail> {
  return jiraFetch<ProjectDetail>(route`/rest/api/3/project/${key}`, {}, who);
}

export async function myPermissions(perms: string[], projectKey?: string): Promise<Record<string, boolean>> {
  const r = projectKey
    ? await jiraFetch<{ permissions: Record<string, { havePermission: boolean }> }>(
        route`/rest/api/3/mypermissions?permissions=${perms.join(',')}&projectKey=${projectKey}`,
      )
    : await jiraFetch<{ permissions: Record<string, { havePermission: boolean }> }>(
        route`/rest/api/3/mypermissions?permissions=${perms.join(',')}`,
      );
  return Object.fromEntries(perms.map((p) => [p, !!r.permissions?.[p]?.havePermission]));
}

export interface Myself {
  accountId: string;
  displayName: string;
  timeZone?: string;
}

export async function myself(): Promise<Myself> {
  return jiraFetch<Myself>(route`/rest/api/3/myself`);
}

export async function getTransitions(key: string, who: Who = {}) {
  const r = await jiraFetch<{ transitions: { id: string; name: string; to: { statusCategory?: { key: string } } }[] }>(
    route`/rest/api/3/issue/${key}/transitions`,
    {},
    who,
  );
  return r.transitions ?? [];
}

export async function doTransition(key: string, id: string, who: Who = {}) {
  await jiraFetch(route`/rest/api/3/issue/${key}/transitions`, { method: 'POST', body: { transition: { id } } }, who);
}

/** Moves an issue to the first transition whose target status is in the given category ('done' | 'new' | 'indeterminate'). */
export async function transitionTo(key: string, category: 'done' | 'new' | 'indeterminate', who: Who = {}) {
  const ts = await getTransitions(key, who);
  const t = ts.find((x) => x.to?.statusCategory?.key === category);
  if (!t) return false;
  await doTransition(key, t.id, who);
  return true;
}

export async function linkIssues(inwardKey: string, outwardKey: string, who: Who = {}) {
  await jiraFetch(
    route`/rest/api/3/issueLink`,
    { method: 'POST', body: { type: { name: 'Relates' }, inwardIssue: { key: inwardKey }, outwardIssue: { key: outwardKey } } },
    who,
  );
}

export async function updateIssueFields(key: string, fields: Record<string, unknown>, who: Who = {}) {
  await jiraFetch(route`/rest/api/3/issue/${key}`, { method: 'PUT', body: { fields } }, who);
}

export async function addLabels(key: string, labels: string[], who: Who = {}) {
  await jiraFetch(
    route`/rest/api/3/issue/${key}`,
    { method: 'PUT', body: { update: { labels: labels.map((l) => ({ add: l })) } } },
    who,
  );
}

export async function serverInfo(who: Who = {}): Promise<{ baseUrl: string }> {
  return jiraFetch<{ baseUrl: string }>(route`/rest/api/3/serverInfo`, {}, who);
}
