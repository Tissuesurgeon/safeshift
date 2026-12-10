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
