/** Setup: status, options, save (admin only, checked server-side), safety leads. */
import type { AppConfig, Clock } from '../shared/types';
import { DEMO_NOW } from '../lib/clock';
import { DEFAULT_STAFF, DEFAULT_WARDS, getConfig, saveConfig, withDefaults } from '../lib/config';
import { listSpaces } from '../lib/confluence';
import { AppError } from '../lib/errors';
import { getProject, listProjects, myPermissions, myself, serverInfo } from '../lib/jira';
import { assessRequestType, listRequestTypes, listServiceDesks, requestTypeFields, requestTypeProblem } from '../lib/jsm';
import { addDays, localParts, zoned } from '../lib/time';

export async function isJiraAdmin(): Promise<boolean> {
  try {
    const p = await myPermissions(['ADMINISTER']);
    return !!p.ADMINISTER;
  } catch {
    return false;
  }
}

export async function requireAdmin(): Promise<void> {
  if (!(await isJiraAdmin())) {
    throw new AppError('NOT_ADMIN', 'Only Jira admins can change SafeShift setup.', 'Ask your Jira admin to open Jira settings → Apps → SafeShift setup.');
  }
}

export async function status() {
  const [config, isAdmin, spaces, desks, me] = await Promise.all([
    getConfig(),
    isJiraAdmin(),
    listSpaces(),
    listServiceDesks(),
    myself().catch(() => undefined),
  ]);
  const c = config ? withDefaults(config) : undefined;
  return {
    configured: !!c?.projectKey,
    isAdmin,
    products: { jira: true, confluence: spaces.connected, jsm: desks.connected && desks.desks.length > 0 },
    config: c ?? null,
    me: me ? { accountId: me.accountId, name: me.displayName, timeZone: me.timeZone } : null,
    isSafetyLead: !!(me && c?.safetyLeads.includes(me.accountId)),
  };
}

export async function options() {
  const [projects, spaces, desks] = await Promise.all([listProjects(), listSpaces(), listServiceDesks()]);
  return {
    projects: projects.filter((p) => p.projectTypeKey !== 'service_desk').map((p) => ({ id: p.id, key: p.key, name: p.name, type: p.projectTypeKey })),
    allProjects: projects.map((p) => ({ id: p.id, key: p.key, name: p.name, type: p.projectTypeKey })),
    confluence: spaces,
    jsm: desks,
  };
}

/** Request types of a desk, each marked usable or not (SafeShift sends summary + description only). */
export async function requestTypes(serviceDeskId: string) {
  const types = (await listRequestTypes(serviceDeskId)).slice(0, 40);
  return Promise.all(
    types.map(async (t) => {
      const fields = await requestTypeFields(serviceDeskId, t.id).catch(() => null);
      if (!fields) return { id: t.id, name: t.name, usable: false, reason: "couldn't read its fields" };
      const a = assessRequestType(fields);
      return { id: t.id, name: t.name, usable: a.usable, ...(a.usable ? {} : { reason: requestTypeProblem(a) }) };
    }),
  );
}

export function pickTaskType(types: { id: string; name: string; subtask: boolean; hierarchyLevel?: number }[]) {
  const std = types.filter((t) => !t.subtask && (t.hierarchyLevel ?? 0) === 0);
  return std.find((t) => t.name.toLowerCase() === 'task') ?? std[0] ?? types.find((t) => !t.subtask);
}

export function demoClock(tz: string, at = new Date()): Clock {
  const today = localParts(at, tz).date;
  return {
    mode: 'demo',
    now: DEMO_NOW,
    handoverAt: '07:00',
    shiftDate: addDays(today, -1),
    anchor: zoned(today, DEMO_NOW, tz).toISOString(),
  };
}

export interface SaveInput {
  projectKey: string;
  confluenceSpaceId?: string | null;
  serviceDeskId?: string | null;
  requestTypeId?: string | null;
  incidentMode?: 'jsm' | 'jira';
  clockMode?: 'demo' | 'live';
  defaultWard?: string;
}

export async function save(input: SaveInput): Promise<AppConfig> {
  await requireAdmin();
  if (!input?.projectKey || !/^[A-Z][A-Z0-9_]{1,9}$/.test(input.projectKey)) {
    throw new AppError('BAD_INPUT', 'Pick a Jira project for the ward.');
  }
  const [project, me, existing, spaces, desks, info] = await Promise.all([
    getProject(input.projectKey),
    myself(),
    getConfig(),
    listSpaces(),
    listServiceDesks(),
    serverInfo().catch(() => undefined),
  ]);
  const taskType = pickTaskType(project.issueTypes ?? []);
  if (!taskType) throw new AppError('BAD_INPUT', `Project ${project.key} has no standard issue type SafeShift can use.`);
  const tz = existing?.timezone || me.timeZone || 'UTC';

  let confluence: AppConfig['confluence'];
  if (input.confluenceSpaceId) {
    const s = spaces.spaces.find((x) => x.id === input.confluenceSpaceId);
    if (!s) throw new AppError('BAD_INPUT', 'That Confluence space is not available.');
    confluence = {
      spaceId: s.id,
      spaceKey: s.key,
      parentPageId: existing?.confluence?.spaceId === s.id ? existing.confluence.parentPageId : undefined,
    };
  }

  let jsm: AppConfig['jsm'];
  let incidentMode: 'jsm' | 'jira' = input.incidentMode === 'jsm' ? 'jsm' : 'jira';
  if (incidentMode === 'jsm') {
    const d = desks.desks.find((x) => x.id === input.serviceDeskId);
    if (!d || !input.requestTypeId) {
      throw new AppError('BAD_INPUT', 'Pick a service desk and request type, or log incidents as Jira issues.');
    }
    const fields = await requestTypeFields(d.id, String(input.requestTypeId));
    const a = assessRequestType(fields);
    if (!a.usable) {
      throw new AppError(
        'BAD_INPUT',
        `SafeShift can't use that request type: ${requestTypeProblem(a)}.`,
        'Pick a request type that asks only for a summary and description, or log incidents as Jira issues.',
      );
    }
    jsm = { serviceDeskId: d.id, requestTypeId: String(input.requestTypeId), projectKey: d.projectKey };
  } else {
    incidentMode = 'jira';
  }

  const keepClock = existing?.clock;
  const clock: Clock =
    input.clockMode === 'live'
      ? { mode: 'live', handoverAt: '07:00' }
      : keepClock?.mode === 'demo'
        ? keepClock
        : demoClock(tz);

  const next: AppConfig = {
    projectKey: project.key,
    projectId: project.id,
    taskTypeId: taskType.id,
    wards: existing?.wards?.length ? existing.wards : DEFAULT_WARDS,
    defaultWard: input.defaultWard || existing?.defaultWard || 'Ward B',
    confluence,
    jsm,
    incidentMode,
    safetyLeads: existing?.safetyLeads ?? [],
    clock,
    timezone: tz,
    staff: existing?.staff?.length ? existing.staff : DEFAULT_STAFF,
    seededAt: existing?.projectKey === project.key ? existing?.seededAt : undefined,
    siteUrl: info?.baseUrl ?? existing?.siteUrl,
  };
  return saveConfig(next);
}

export async function setSafetyLead(add: boolean): Promise<AppConfig> {
  await requireAdmin();
  const config = await getConfig();
  if (!config) throw new AppError('NOT_CONFIGURED', 'Save the setup first.');
  const me = await myself();
  const leads = new Set(config.safetyLeads ?? []);
  if (add) leads.add(me.accountId);
  else leads.delete(me.accountId);
  return saveConfig({ ...config, safetyLeads: [...leads] });
}
