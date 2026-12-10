/** Safety-lead review of patterns. Server-side check: caller's accountId must be in config.safetyLeads. */
import type { AppConfig, Pattern, PatternStatus } from '../shared/types';
import { currentShift, nowFor } from '../lib/clock';
import { requireConfig } from '../lib/config';
import { AppError } from '../lib/errors';
import { keys, store } from '../lib/kvs';
import { startJob } from '../lib/queue';
import { listPatterns, toAlert } from './alerts';
import { getMe } from './ward';

const ID_RE = /^[a-z]+:[a-z0-9+-]+:(day|night)$/;

async function requireLead() {
  const config = await requireConfig();
  const me = await getMe(config);
  if (!me.isSafetyLead) {
    throw new AppError('NOT_SAFETY_LEAD', 'Only safety leads can review patterns.', 'Ask a Jira admin to add you as a safety lead in SafeShift setup.');
  }
  return { config, me };
}

async function load(id: unknown): Promise<Pattern> {
  if (typeof id !== 'string' || !ID_RE.test(id)) throw new AppError('BAD_INPUT', 'Unknown pattern.');
  const p = await store.get<Pattern>(keys.pattern(id));
  if (!p) throw new AppError('NOT_FOUND', 'That pattern no longer exists. Run a scan to refresh.');
  return p;
}

const save = async (p: Pattern) => {
  await store.set(keys.pattern(p.id), p);
  return p;
};

export async function list(input: { status?: unknown }) {
  const config = await requireConfig();
  const me = await getMe(config);
  const status = typeof input.status === 'string' ? (input.status as PatternStatus) : undefined;
  const all = (await listPatterns()).filter((p) => (status ? p.status === status : p.status !== 'resolved'));
  const order: Record<string, number> = { 'needs-review': 0, 'in-handovers': 1, watching: 2, dismissed: 3, resolved: 4 };
  all.sort((a, b) => order[a.status] - order[b.status] || b.count - a.count);
  return { patterns: all, isSafetyLead: me.isSafetyLead, alerts: all.filter((p) => p.status === 'in-handovers').map((p) => toAlert(p, config)) };
}

/** Next shift start (local HH:MM) after the current one: what nurses see in the toast. */
export function nextShiftStart(config: AppConfig) {
  return currentShift(config).shift === 'night' ? '07:00' : '19:00';
}

export async function approve(input: { id?: unknown; alertText?: unknown; wards?: unknown; days?: unknown }) {
  const { config, me } = await requireLead();
  const p = await load(input.id);
  const text = typeof input.alertText === 'string' ? input.alertText.trim().slice(0, 400) : '';
  if (text && text.length < 10) throw new AppError('BAD_INPUT', 'The alert text is too short.');
  const wards = Array.isArray(input.wards) ? input.wards.map(String).filter((w) => p.wards.includes(w)) : p.wards;
  if (!wards.length) throw new AppError('BAD_INPUT', 'Pick at least one ward.', undefined, p.wards);
  const days = Number(input.days) === 7 ? 7 : 14;
  const now = nowFor(config);
  const next = await save({
    ...p,
    prevStatus: p.status,
    status: 'in-handovers',
    wards,
    alertText: text || p.alertText,
    alertEdited: p.alertEdited || (!!text && text !== p.alertText),
    approvedBy: me.accountId,
    approvedByName: me.name,
    approvedOn: now.toISOString(),
    expiresAt: new Date(now.getTime() + days * 86400000).toISOString(),
  });
  console.log(`[safeshift] pattern approved ${p.id} days=${days}`);
  return { pattern: next, from: nextShiftStart(config) };
}

export async function dismiss(input: { id?: unknown; reason?: unknown }) {
  const { config } = await requireLead();
  const p = await load(input.id);
  return save({ ...p, prevStatus: p.status, status: 'dismissed', dismissedAt: nowFor(config).toISOString(), dismissedCount: p.count });
}

export async function watch(input: { id?: unknown }) {
  const { config } = await requireLead();
  const p = await load(input.id);
  return save({ ...p, prevStatus: p.status, status: 'watching', watchingSince: nowFor(config).toISOString() });
}

export async function undo(input: { id?: unknown }) {
  await requireLead();
  const p = await load(input.id);
  const back = p.prevStatus && p.prevStatus !== p.status ? p.prevStatus : 'needs-review';
  return save({
    ...p,
    status: back,
    prevStatus: p.status,
    ...(p.status === 'in-handovers' ? { approvedBy: undefined, approvedByName: undefined, approvedOn: undefined, expiresAt: undefined } : {}),
  });
}

export async function scanNow() {
  await requireLead();
  return { jobId: await startJob('patternScan', ['Reading incidents', 'Looking for patterns']) };
}
