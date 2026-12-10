/** Pure maths for the safety lead dashboard. No I/O. */
import type { HeatGridDTO, IncidentType, KpiDTO, LeadRange, WeeklyRow } from '../shared/types';
import { addDays, fmtMonthDay, localParts } from '../lib/time';

export interface TrendRow {
  key: string;
  type: IncidentType;
  ward: string;
  shift: 'day' | 'night';
  harm: string;
  occurredAt: string;
}

export const HEAT_COLS = ['07–11', '11–15', '15–19', '19–23', '23–03', '03–07'];

/** 4-hour block index for a local hour (07–11 → 0 … 03–07 → 5). */
export function blockOf(hour: number): number {
  return Math.floor((((hour - 7) % 24) + 24) % 24 / 4);
}

/** Monday of the week containing `date` (YYYY-MM-DD). */
export function weekStart(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sun
  return addDays(date, -((wd + 6) % 7));
}

const KEY: Record<IncidentType, keyof Omit<WeeklyRow, 'week'>> = {
  fall: 'falls',
  med: 'medication',
  near: 'nearMiss',
  other: 'nearMiss',
  pressure: 'pressure',
};

const DAYS_OF: Record<LeadRange, number> = { '7d': 7, '30d': 30, '8w': 56 };

export function inRange<T extends TrendRow>(rows: T[], now: Date, days: number, offsetDays = 0): T[] {
  const end = now.getTime() - offsetDays * 86400000;
  const start = end - days * 86400000;
  return rows.filter((r) => {
    const t = new Date(r.occurredAt).getTime();
    return t > start && t <= end + 3600000;
  });
}

/** Chart buckets: daily for 7d, weekly (Monday) for 30d (5 weeks) and 8w (8 weeks). */
export function buckets(rows: TrendRow[], range: LeadRange, now: Date, tz: string): WeeklyRow[] {
  const today = localParts(now, tz).date;
  const empty = (week: string): WeeklyRow => ({ week, falls: 0, medication: 0, nearMiss: 0, pressure: 0 });
  if (range === '7d') {
    const dates = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    const out = dates.map((d) => empty(fmtMonthDay(d)));
    for (const r of rows) {
      const i = dates.indexOf(localParts(new Date(r.occurredAt), tz).date);
      if (i >= 0) out[i][KEY[r.type]]++;
    }
    return out;
  }
  const n = range === '30d' ? 5 : 8;
  const thisWeek = weekStart(today);
  const weeks = Array.from({ length: n }, (_, i) => addDays(thisWeek, (i - n + 1) * 7));
  const out = weeks.map((w) => empty(fmtMonthDay(w)));
  for (const r of rows) {
    const i = weeks.indexOf(weekStart(localParts(new Date(r.occurredAt), tz).date));
    if (i >= 0) out[i][KEY[r.type]]++;
  }
  return out;
}

export function heatGrid(rows: TrendRow[], wards: string[], tz: string): HeatGridDTO {
  const values = wards.map(() => HEAT_COLS.map(() => 0));
  for (const r of rows) {
    const wi = wards.indexOf(r.ward);
    if (wi < 0) continue;
    values[wi][blockOf(localParts(new Date(r.occurredAt), tz).hour)]++;
  }
  return { rows: wards, cols: HEAT_COLS, values };
}

export function pctDelta(cur: number, prev: number): string {
  if (prev === 0) return cur === 0 ? 'No change vs previous 8' : `+${cur} vs none before`;
  const p = Math.round(((cur - prev) / prev) * 100);
  return `${p > 0 ? '+' : p < 0 ? '−' : '±'}${Math.abs(p)}% vs previous 8`;
}

/** Weekly totals for the last 8 weeks, oldest → newest (by days ago, not calendar). */
export function weeklyTrend(rows: TrendRow[], now: Date, pred: (r: TrendRow) => boolean = () => true): number[] {
  return Array.from({ length: 8 }, (_, w) => inRange(rows, now, 7, (7 - w) * 7).filter(pred).length);
}

export function buildLeadKpis(args: {
  rows: TrendRow[];
  now: Date;
  patterns: { status: string; bars: number[] }[];
  wardLabel?: (w: string) => string;
}): KpiDTO[] {
  const { rows, now, patterns } = args;
  const cur = inRange(rows, now, 56);
  const prev = inRange(rows, now, 56, 56);
  const falls = cur.filter((r) => r.type === 'fall');
  const groups = new Map<string, number>();
  for (const f of falls) groups.set(`${f.ward}|${f.shift}`, (groups.get(`${f.ward}|${f.shift}`) ?? 0) + 1);
  const top = [...groups.entries()].sort((a, b) => b[1] - a[1])[0];
  const live = patterns.filter((p) => ['needs-review', 'in-handovers', 'watching'].includes(p.status));
  const waiting = live.filter((p) => p.status === 'needs-review').length;
  const lowHarm = cur.filter((r) => r.harm === 'none' || r.harm === 'low').length;
  const lowPct = cur.length ? Math.round((lowHarm / cur.length) * 100) : 100;
  const lowTrend = Array.from({ length: 8 }, (_, w) => {
    const wk = inRange(rows, now, 7, (7 - w) * 7);
    return wk.length ? Math.round((wk.filter((r) => r.harm === 'none' || r.harm === 'low').length / wk.length) * 100) : 100;
  });
  const topBars = live.reduce<number[]>((acc, p) => p.bars.map((b, i) => b + (acc[i] ?? 0)), []);
  return [
    {
      id: 'inc', icon: 'shield-alert', label: 'Incidents · 8 weeks', value: cur.length, delta: pctDelta(cur.length, prev.length),
      tone: cur.length > prev.length ? 'bad' : cur.length < prev.length ? 'good' : 'flat', trend: weeklyTrend(rows, now), color: 'var(--sev-critical)',
    },
    {
      id: 'falls', icon: 'person-standing', label: 'Falls', value: falls.length,
      delta: top && falls.length ? `${top[0].split('|')[0]} ${top[0].split('|')[1]}s = ${Math.round((top[1] / falls.length) * 100)}%` : 'None in 8 weeks',
      tone: falls.length ? 'bad' : 'good', trend: weeklyTrend(rows, now, (r) => r.type === 'fall'), color: 'var(--sev-high)',
    },
    {
      id: 'patterns', icon: 'radar', label: 'Live patterns', value: live.length, delta: waiting ? `${waiting} waiting for you` : 'None waiting',
      tone: waiting ? 'bad' : 'flat', trend: topBars.length ? topBars : Array(8).fill(0), color: 'var(--brand-2)',
    },
    {
      id: 'harm', icon: 'heart-pulse', label: 'No or low harm', value: lowPct, delta: `% of ${cur.length} reports · 8 weeks`,
      tone: lowPct >= 80 ? 'good' : 'flat', trend: lowTrend, color: 'var(--brand)',
    },
  ];
}

export const rangeDays = (r: LeadRange) => DAYS_OF[r];
