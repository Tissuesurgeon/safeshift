/** Safety alerts = approved, unexpired patterns that cover this ward + shift. */
import type { AppConfig, Pattern, SafetyAlertDTO, ShiftName } from '../shared/types';
import { nowFor } from '../lib/clock';
import { store } from '../lib/kvs';
import { addDays, fmtShort, localParts } from '../lib/time';
import { TYPE_LABEL } from './seedData';

export async function listPatterns(): Promise<Pattern[]> {
  const rows = await store.list<Pattern>('pattern:');
  return rows.map((r) => r.value);
}

const PLURAL: Record<string, string> = {
  fall: 'falls',
  med: 'late or missed doses',
  near: 'near misses',
  pressure: 'pressure areas',
  other: 'incidents',
};

export function toAlert(p: Pattern, config: AppConfig, ward?: string): SafetyAlertDTO {
  const now = nowFor(config);
  const today = localParts(now, config.timezone).date;
  const wards = p.wards.join(' and ');
  const actions = p.alertText
    .split(/(?<=[.;])\s+/)
    .map((s) => s.replace(/[.;]$/, '').trim())
    .filter(Boolean)
    .slice(0, 3);
  return {
    id: p.id,
    title: p.title,
    headline: `${p.count} ${PLURAL[p.type] ?? 'incidents'}`,
    rest: `on ${ward && p.wards.length > 1 ? wards : wards} in 14 days, ${p.shift === 'night' ? 'on night shift' : 'on day shift'}`,
    body: p.alertText,
    days: p.days?.length === 14 ? p.days : Array(14).fill(0),
    from: fmtShort(addDays(today, -13)),
    to: 'Today',
    stats: p.stats ?? [
      { value: String(p.count), label: '14 days' },
      { value: String(p.c30), label: '30 days' },
      { value: p.baseline.toFixed(1), label: 'usual per 14d' },
    ],
    actions: actions.length ? actions : [p.alertText],
    approvedBy: p.approvedByName,
    approvedOn: p.approvedOn,
  };
}

export async function alertsFor(config: AppConfig, where: { ward: string; shift: ShiftName }): Promise<SafetyAlertDTO[]> {
  const now = nowFor(config).getTime();
  const all = await listPatterns();
  return all
    .filter(
      (p) =>
        p.status === 'in-handovers' &&
        p.wards.includes(where.ward) &&
        p.shift === where.shift &&
        (!p.expiresAt || new Date(p.expiresAt).getTime() > now),
    )
    .sort((a, b) => b.count - a.count)
    .map((p) => toAlert(p, config, where.ward));
}

export { TYPE_LABEL };
