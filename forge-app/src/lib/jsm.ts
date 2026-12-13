/** Jira Service Management wrappers. JSM is optional: degrade to `connected: false`. */
import { route } from '@forge/api';
import { HttpError } from './errors';
import { jiraFetch, type Who } from './jira';

export interface ServiceDesk {
  id: string;
  projectId: string;
  projectKey: string;
  projectName: string;
}

export interface RequestType {
  id: string;
  name: string;
  description?: string;
}

export async function listServiceDesks(who: Who = {}): Promise<{ connected: boolean; desks: ServiceDesk[] }> {
  try {
    const r = await jiraFetch<{ values: ServiceDesk[] }>(route`/rest/servicedeskapi/servicedesk?limit=50`, {}, who);
    return { connected: true, desks: r.values ?? [] };
  } catch (e) {
    console.warn('[safeshift] JSM unavailable', e instanceof HttpError ? e.status : 'error');
    return { connected: false, desks: [] };
  }
}

export async function listRequestTypes(serviceDeskId: string, who: Who = {}): Promise<RequestType[]> {
  const r = await jiraFetch<{ values: RequestType[] }>(
    route`/rest/servicedeskapi/servicedesk/${serviceDeskId}/requesttype?limit=100`,
    {},
    who,
  );
  return r.values ?? [];
}

export interface RequestTypeField {
  fieldId: string;
  name: string;
  required: boolean;
}

/**
 * Can SafeShift raise a request of this type? It sends only summary + description, so the type must
 * accept both and require nothing else. (A type without a summary field rejects the request with HTTP 400.)
 */
export function assessRequestType(fields: RequestTypeField[]): { usable: boolean; missing: string[]; extra: string[] } {
  const ids = new Set(fields.map((f) => f.fieldId));
  const missing = ['summary', 'description'].filter((id) => !ids.has(id));
  const extra = fields.filter((f) => f.required && !['summary', 'description'].includes(f.fieldId)).map((f) => f.name);
  return { usable: missing.length === 0 && extra.length === 0, missing, extra };
}

/** Explain why a request type can't be used, for setup and incident errors. */
export function requestTypeProblem(a: { missing: string[]; extra: string[] }): string {
  if (a.missing.length) return `it has no ${a.missing.join(' or ')} field`;
  return `it needs extra fields (${a.extra.join(', ')})`;
}

export async function requestTypeFields(serviceDeskId: string, requestTypeId: string, who: Who = {}) {
  const r = await jiraFetch<{ requestTypeFields: RequestTypeField[] }>(
    route`/rest/servicedeskapi/servicedesk/${serviceDeskId}/requesttype/${requestTypeId}/field`,
    {},
    who,
  );
  return r.requestTypeFields ?? [];
}

export async function createRequest(
  p: { serviceDeskId: string; requestTypeId: string; summary: string; description: string },
  who: Who = {},
): Promise<{ issueId: string; issueKey: string; _links?: { web?: string } }> {
  return jiraFetch(
    route`/rest/servicedeskapi/request`,
    {
      method: 'POST',
      body: {
        serviceDeskId: p.serviceDeskId,
        requestTypeId: p.requestTypeId,
        requestFieldValues: { summary: p.summary, description: p.description },
      },
    },
    who,
  );
}
