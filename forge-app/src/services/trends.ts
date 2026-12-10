/** Incident counts by type × ward × shift over a window (used by the Rovo action, ask and the lead dashboard). */
import type { IncidentType, ShiftName, SsProps } from '../shared/types';
import { nowFor } from '../lib/clock';
import { requireConfig, resolveWard } from '../lib/config';
import { AppError } from '../lib/errors';
import { searchJql, type Who } from '../lib/jira';
import { q, wardLabel } from '../lib/jql';
import { TYPE_LABEL } from './seedData';

export interface IncidentRow {
  key: string;
  type: IncidentType;
  ward: string;
  shift: ShiftName;
  harm: string;
  occurredAt: string;
  sample: boolean;
}

/** All SafeShift incidents (optionally one ward), newest first. */
export async function loadIncidents(opts: { ward?: string; who?: Who } = {}): Promise<IncidentRow[]> {
  const config = await requireConfig();
  const wardClause = opts.ward ? ` AND labels = ${q(wardLabel(resolveWard(config, opts.ward).name))}` : '';
  const issues = await searchJql(`labels = "safeshift" AND labels = "ss-incident"${wardClause} ORDER BY created DESC`, ['labels'], opts.who ?? {}, 1000);
  const out: IncidentRow[] = [];
  for (const i of issues) {
    const p = i.properties?.safeshift as SsProps | undefined;
    if (!p?.incident) continue;
    out.push({ key: i.key, type: p.incident.type, ward: p.ward, shift: p.shift, harm: p.incident.harm, occurredAt: p.incident.occurredAt, sample: !!p.sample });
  }
  return out.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

export async function getWardSafetyTrends(input: { ward?: unknown; days?: unknown }, who: Who = {}) {
  const config = await requireConfig();
  const raw = input.days === undefined || input.days === null || input.days === '' ? 30 : Number(input.days);
  if (!Number.isInteger(raw) || raw < 1 || raw > 90) throw new AppError('BAD_INPUT', 'days must be a whole number from 1 to 90.');
  const days = raw;
  const ward = typeof input.ward === 'string' && input.ward.trim() ? resolveWard(config, input.ward).name : undefined;
  const now = nowFor(config).getTime();
  const since = now - days * 86400000;
  const all = await loadIncidents({ ward, who });
  const rows = all.filter((r) => {
    const t = new Date(r.occurredAt).getTime();
    return t >= since && t <= now + 86400000;
  });
  const byType: Record<string, number> = {};
  const cells: Record<string, number> = {};
  for (const r of rows) {
    byType[r.type] = (byType[r.type] ?? 0) + 1;
    const k = `${r.ward}|${r.shift}|${r.type}`;
    cells[k] = (cells[k] ?? 0) + 1;
  }
  const hotspots = Object.entries(cells)
    .map(([k, count]) => {
      const [w, shift, type] = k.split('|');
      return { ward: w, shift, type, label: `${TYPE_LABEL[type as IncidentType] ?? type} · ${w} · ${shift}`, count };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  return {
    days,
    ward: ward ?? 'All wards',
    total: rows.length,
    byType,
    byShift: { day: rows.filter((r) => r.shift === 'day').length, night: rows.filter((r) => r.shift === 'night').length },
    hotspots,
    sample: rows.some((r) => r.sample),
  };
}

/* ---------------- safety lead dashboard ---------------- */

import type { LeadDashboard, LeadRange } from '../shared/types';
import { keys as kvKeys, store as kv } from '../lib/kvs';
import { listPatterns } from './alerts';
import { buckets, buildLeadKpis, heatGrid, inRange, rangeDays } from './trendMath';

const RANGES: LeadRange[] = ['7d', '30d', '8w'];
const CACHE_MS = 2 * 60 * 1000;

export async function getLeadDashboard(input: { range?: unknown; fresh?: boolean }): Promise<LeadDashboard> {
  const range = RANGES.includes(input.range as LeadRange) ? (input.range as LeadRange) : '8w';
  const cacheKey = kvKeys.cache(`lead:${range}`);
  if (!input.fresh) {
    const hit = await kv.get<LeadDashboard>(cacheKey);
    if (hit && Date.now() - new Date(hit.computedAt).getTime() < CACHE_MS) return hit;
  }
  const config = await requireConfig();
  const now = nowFor(config);
  const [rows, patterns] = await Promise.all([loadIncidents({}), listPatterns()]);
  const sel = inRange(rows, now, rangeDays(range));
  const dash: LeadDashboard = {
    range,
    kpis: buildLeadKpis({ rows, now, patterns }),
    weekly: buckets(sel, range, now, config.timezone),
    heat: heatGrid(sel, config.wards.map((w) => w.name), config.timezone),
    total: sel.length,
    computedAt: new Date().toISOString(),
  };
  await kv.set(cacheKey, dash);
  return dash;
}

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV without free text: key, occurredAt, ward, shift, type, harm, sample. */
export async function exportCsv(input: { range?: unknown }): Promise<{ filename: string; csv: string; rows: number }> {
  const range = RANGES.includes(input.range as LeadRange) ? (input.range as LeadRange) : '8w';
  const config = await requireConfig();
  const now = nowFor(config);
  const rows = inRange(await loadIncidents({}), now, rangeDays(range));
  const lines = [['key', 'occurredAt', 'ward', 'shift', 'type', 'harm', 'sample'].join(',')];
  for (const r of rows) lines.push([r.key, r.occurredAt, r.ward, r.shift, r.type, r.harm, r.sample ? 'yes' : 'no'].map(csvCell).join(','));
  return { filename: `safeshift-incidents-${range}-${now.toISOString().slice(0, 10)}.csv`, csv: lines.join('\n'), rows: rows.length };
}
