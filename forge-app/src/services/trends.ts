/** Incident counts by type × ward × shift over a window (used by the Rovo action, ask and the lead dashboard). */
import type { IncidentType, ShiftName, SsProps } from '../shared/types';
import { nowFor } from '../lib/clock';
import { requireConfig, resolveWard } from '../lib/config';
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
  const days = Math.max(1, Math.min(180, Math.round(Number(input.days) || 30)));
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
