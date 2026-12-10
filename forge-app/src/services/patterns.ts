/**
 * Pattern engine. Pure core (computeCandidates / mergePattern) + I/O wrapper (scanPatterns).
 * A candidate is a (type, ward, shift) group with c14 >= 3 and c14 >= 2 × max(baseline14, 0.5).
 * The same (type, shift) on 2+ wards merges into one cross-ward pattern.
 * LLM copy is only requested when the pattern's inputs change (inputHash), so the hourly scan is usually LLM-free.
 */
import type { AppConfig, Harm, IncidentType, Pattern, Severity, ShiftName } from '../shared/types';
import { nowFor } from '../lib/clock';
import { requireConfig } from '../lib/config';
import { keys, slug, store } from '../lib/kvs';
import { chatJson, isObj, str } from '../lib/llm';
import { localParts } from '../lib/time';
import { listPatterns } from './alerts';
import { loadIncidents, type IncidentRow } from './trends';

const DAY = 86400000;

export interface Candidate {
  id: string;
  type: IncidentType;
  wards: string[];
  shift: ShiftName;
  severity: Severity;
  c14: number;
  c30: number;
  baseline: number;
  bars: number[];
  days: number[];
  incidentKeys: string[];
  hours: number[];
  harms: Harm[];
}

const groupKey = (r: Pick<IncidentRow, 'type' | 'ward' | 'shift'>) => `${r.type}|${r.ward}|${r.shift}`;

function severityOf(c14: number, harms: Harm[]): Severity {
  if (harms.includes('severe') || c14 >= 5) return 'critical';
  if (c14 >= 4 || harms.includes('moderate')) return 'high';
  return 'medium';
}

export const patternId = (type: string, wards: string[], shift: string) => `${type}:${wards.map(slug).sort().join('+')}:${shift}`;

interface GroupStats {
  rows14: IncidentRow[];
  c14: number;
  c30: number;
  baseline: number;
  bars: number[];
  days: number[];
}

function stats(rows: IncidentRow[], now: number): GroupStats {
  const age = (r: IncidentRow) => (now - new Date(r.occurredAt).getTime()) / DAY;
  const valid = rows.filter((r) => age(r) >= -1 && age(r) < 56);
  const rows14 = valid.filter((r) => age(r) < 14);
  const c30 = valid.filter((r) => age(r) < 30).length;
  // Baseline: the 6 weeks (42 days) before the last 14 days, per 14 days.
  const before = valid.filter((r) => age(r) >= 14 && age(r) < 56).length;
  const baseline = Math.round((before / 3) * 100) / 100;
  const bars = Array.from({ length: 8 }, (_, w) => valid.filter((r) => Math.floor(Math.max(0, age(r)) / 7) === 7 - w).length);
  const days = Array.from({ length: 14 }, (_, d) => rows14.filter((r) => Math.floor(Math.max(0, age(r))) === 13 - d).length);
  return { rows14, c14: rows14.length, c30, baseline, bars, days };
}

const isCandidate = (s: GroupStats) => s.c14 >= 3 && s.c14 >= 2 * Math.max(s.baseline, 0.5);

/** Pure: incidents → candidates (with cross-ward merge). */
export function computeCandidates(incidents: IncidentRow[], now: Date, tz: string): Candidate[] {
  const t = now.getTime();
  const groups = new Map<string, IncidentRow[]>();
  for (const r of incidents) {
    const k = groupKey(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  const hits: { type: IncidentType; ward: string; shift: ShiftName; rows: IncidentRow[]; s: GroupStats }[] = [];
  for (const [k, rows] of groups) {
    const s = stats(rows, t);
    if (!isCandidate(s)) continue;
    const [type, ward, shift] = k.split('|') as [IncidentType, string, ShiftName];
    hits.push({ type, ward, shift, rows, s });
  }
  const byTypeShift = new Map<string, typeof hits>();
  for (const h of hits) {
    const k = `${h.type}|${h.shift}`;
    if (!byTypeShift.has(k)) byTypeShift.set(k, []);
    byTypeShift.get(k)!.push(h);
  }
  const out: Candidate[] = [];
  for (const group of byTypeShift.values()) {
    const wards = group.map((g) => g.ward).sort();
    const rows = group.flatMap((g) => g.rows);
    const s = stats(rows, t);
    const harms = s.rows14.map((r) => r.harm as Harm);
    out.push({
      id: patternId(group[0].type, wards, group[0].shift),
      type: group[0].type,
      wards,
      shift: group[0].shift,
      severity: severityOf(s.c14, harms),
      c14: s.c14,
      c30: s.c30,
      baseline: s.baseline,
      bars: s.bars,
      days: s.days,
      incidentKeys: s.rows14.map((r) => r.key).sort(),
      hours: s.rows14.map((r) => localParts(new Date(r.occurredAt), tz).hour),
      harms,
    });
  }
  return out.sort((a, b) => b.c14 - a.c14);
}

/* ---------------- copy ---------------- */

const NOUN: Record<IncidentType, [string, string]> = {
  fall: ['fall', 'Falls'],
  med: ['late or missed dose', 'Late or missed doses'],
  near: ['near miss', 'Near misses'],
  pressure: ['pressure ulcer', 'Pressure ulcers'],
  other: ['incident', 'Incidents'],
};

const ALERT_TEMPLATE: Record<IncidentType, string> = {
  fall: 'Night staff: offer toileting rounds at 01:00 and 03:00 for falls-risk patients; check bed height, rails and call bells at handover.',
  med: 'Check time-critical doses (insulin, antibiotics) at 22:00 and flag anything due during busy periods to the nurse in charge.',
  near: 'Pause and double-check at the bedside before giving medicines or moving patients; report near misses so trends stay visible.',
  pressure: 'Check skin on every turn for high-risk patients and update the repositioning chart each shift.',
  other: 'Review recent incidents at the safety huddle and agree one change for this shift.',
};

export function hourCluster(hours: number[]): string {
  if (!hours.length) return '';
  const night = (h: number) => (h < 12 ? h + 24 : h); // so 23:00 and 01:00 sit together
  const sorted = [...hours].sort((a, b) => night(a) - night(b));
  let best = { from: sorted[0], to: sorted[0], n: 1 };
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && night(sorted[j + 1]) - night(sorted[i]) <= 3) j++;
    if (j - i + 1 > best.n) best = { from: sorted[i], to: sorted[j], n: j - i + 1 };
  }
  if (best.n < 2) return '';
  const pad = (h: number) => `${String(h % 24).padStart(2, '0')}:00`;
  return `${best.n} of ${hours.length} between ${pad(best.from)} and ${pad((best.to + 1) % 24)}`;
}

export function templateCopy(c: Candidate): { title: string; detail: string; alertText: string } {
  const wards = c.wards.join(' and ').replace(/^Ward (\w) and Ward (\w)$/, 'Wards $1 and $2');
  const shift = c.shift === 'night' ? 'night shifts' : 'day shifts';
  const cluster = hourCluster(c.hours);
  return {
    title: `${NOUN[c.type][1]} on ${wards} ${shift}`,
    detail: `${c.c14} in 14 days, usually ${c.baseline < 1 ? 'under 1' : c.baseline.toFixed(1)}.${cluster ? ` ${cluster}.` : ''} ${c.c30} in 30 days.`,
    alertText: ALERT_TEMPLATE[c.type],
  };
}

const COPY_SYSTEM = `You write short, factual patient-safety pattern summaries for a hospital safety lead.
Given counts and times only (no patient details), return JSON:
{"title":"≤ 9 words","detail":"≤ 25 words, factual, with the numbers and any time-of-day cluster","alertText":"≤ 30 words for nurses, action first, practical, no blame"}`;

async function llmCopy(c: Candidate) {
  const r = await chatJson({
    system: COPY_SYSTEM,
    user: JSON.stringify({
      type: NOUN[c.type][1], wards: c.wards, shift: c.shift, last14Days: c.c14, last30Days: c.c30, usualPer14Days: c.baseline,
      weeklyCounts: c.bars, hoursOfDay: c.hours, harmLevels: c.harms,
    }),
    validate: (x) => {
      if (!isObj(x)) return null;
      const title = str(x.title, 80);
      const detail = str(x.detail, 220);
      const alertText = str(x.alertText, 260);
      return title && detail && alertText ? { title, detail, alertText } : null;
    },
    maxTokens: 400,
    timeoutMs: 20000,
    prefer: 'haiku',
    tag: 'pattern',
  });
  return r.ok ? r.data : null;
}

export const inputHash = (c: Candidate) => [c.type, c.wards.join('+'), c.shift, c.c14, c.c30, c.bars.join(','), c.incidentKeys.join(',')].join('|');

/* ---------------- merge ---------------- */

/** Pure: merges a fresh candidate with stored state. Keeps review decisions and lead-edited alert text. */
export function mergePattern(
  prev: Pattern | undefined,
  c: Candidate,
  copy: { title: string; detail: string; alertText: string; source: 'llm' | 'template' } | null,
  nowIso: string,
): Pattern {
  let status = prev?.status ?? 'needs-review';
  let prevStatus = prev?.prevStatus;
  if (prev?.status === 'resolved') {
    prevStatus = 'resolved';
    status = 'needs-review';
  }
  if (prev?.status === 'dismissed' && c.c14 >= (prev.dismissedCount ?? prev.count) + 2) {
    prevStatus = 'dismissed';
    status = 'needs-review';
  }
  const base = copy ?? { title: prev?.title ?? '', detail: prev?.detail ?? '', alertText: prev?.alertText ?? '', source: prev?.copySource ?? 'template' };
  return {
    id: c.id,
    type: c.type,
    wards: c.wards,
    shift: c.shift,
    severity: c.severity,
    status,
    prevStatus,
    title: base.title,
    detail: base.detail,
    alertText: prev?.alertEdited ? prev.alertText : base.alertText,
    alertEdited: prev?.alertEdited,
    count: c.c14,
    c30: c.c30,
    unit: 'in 14 days',
    baseline: c.baseline,
    bars: c.bars,
    days: c.days,
    incidentKeys: c.incidentKeys,
    firstSeen: prev?.firstSeen ?? nowIso,
    lastSeen: nowIso,
    inputHash: inputHash(c),
    copySource: base.source,
    approvedBy: prev?.approvedBy,
    approvedByName: prev?.approvedByName,
    approvedOn: prev?.approvedOn,
    expiresAt: prev?.expiresAt,
    watchingSince: prev?.watchingSince,
    dismissedAt: prev?.dismissedAt,
    dismissedCount: prev?.dismissedCount,
    stats: [
      { value: String(c.c14), label: '14 days' },
      { value: String(c.c30), label: '30 days' },
      { value: c.baseline < 1 ? '<1' : c.baseline.toFixed(1), label: 'usual per 14d' },
    ],
  };
}

/** Pure: a stored pattern that is no longer a candidate. Resolves after 14 days below threshold. */
export function belowThreshold(p: Pattern, now: Date): Pattern {
  if (p.status === 'resolved' || p.status === 'dismissed') return p;
  const since = p.belowSince ?? now.toISOString();
  const resolved = now.getTime() - new Date(since).getTime() >= 14 * DAY;
  return { ...p, belowSince: since, ...(resolved ? { status: 'resolved' as const, prevStatus: p.status } : {}) };
}

/* ---------------- I/O ---------------- */

const LOCK_MS = 10 * 60 * 1000;

async function withLock<T>(name: string, fn: () => Promise<T>): Promise<T | null> {
  const k = keys.lock(name);
  const held = await store.get<{ until: number }>(k);
  if (held && held.until > Date.now()) return null;
  await store.set(k, { until: Date.now() + LOCK_MS });
  try {
    return await fn();
  } finally {
    await store.del(k).catch(() => undefined);
  }
}

export async function scanPatterns(): Promise<{ candidates: number; changed: number; llmCalls: number } | null> {
  return withLock('patternScan', async () => {
    const config: AppConfig = await requireConfig();
    const now = nowFor(config);
    const nowIso = now.toISOString();
    const incidents = await loadIncidents({ who: { asApp: true } });
    const candidates = computeCandidates(incidents, now, config.timezone);
    const stored = new Map((await listPatterns()).map((p) => [p.id, p]));
    let changed = 0;
    let llmCalls = 0;
    for (const c of candidates) {
      const prev = stored.get(c.id);
      stored.delete(c.id);
      const needCopy = !prev || prev.inputHash !== inputHash(c) || !prev.title;
      let copy: { title: string; detail: string; alertText: string; source: 'llm' | 'template' } | null = null;
      if (needCopy) {
        const ai = await llmCopy(c);
        if (ai) llmCalls++;
        copy = ai ? { ...ai, source: 'llm' } : { ...templateCopy(c), source: 'template' };
      }
      const next = mergePattern(prev, c, copy, nowIso);
      if (!prev || prev.inputHash !== next.inputHash || prev.status !== next.status || prev.belowSince) {
        delete next.belowSince;
        await store.set(keys.pattern(c.id), next);
        changed++;
      }
    }
    for (const p of stored.values()) {
      const next = belowThreshold(p, now);
      if (next !== p && (next.status !== p.status || next.belowSince !== p.belowSince)) {
        await store.set(keys.pattern(p.id), next);
        changed++;
      }
    }
    console.log(`[safeshift] pattern scan: incidents=${incidents.length} candidates=${candidates.length} changed=${changed} llm=${llmCalls}`);
    return { candidates: candidates.length, changed, llmCalls };
  });
}

/** Scheduled trigger handler (hourly). */
export async function patternScan() {
  try {
    await scanPatterns();
  } catch (e) {
    console.warn('[safeshift] scheduled pattern scan failed', e instanceof Error ? e.message : '');
  }
  return { statusCode: 200 };
}
