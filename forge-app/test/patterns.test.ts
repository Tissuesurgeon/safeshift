import { describe, expect, it, vi } from 'vitest';
vi.mock('@forge/kvs', () => ({ kvs: {}, WhereConditions: {} }));
vi.mock('@forge/events', () => ({ Queue: class {} }));
vi.mock('@forge/llm', () => ({ chat: vi.fn(), list: vi.fn() }));
import { belowThreshold, computeCandidates, hourCluster, mergePattern, templateCopy } from '../src/services/patterns';
import { allSeedIncidents } from '../src/services/seedData';
import { shiftOf } from '../src/lib/clock';
import { addDays, zoned } from '../src/lib/time';
import type { IncidentRow } from '../src/services/trends';

const TZ = 'Africa/Accra';
const TODAY = '2026-11-14';
const NOW = zoned(TODAY, '06:18', TZ);

function seedRows(): IncidentRow[] {
  return allSeedIncidents().map(([daysAgo, time, ward, type, harm], i) => {
    const at = zoned(addDays(TODAY, -daysAgo), time, TZ);
    return { key: `SS-${i + 1}`, type, ward, shift: shiftOf(at, TZ).shift, harm, occurredAt: at.toISOString(), sample: true };
  });
}

const row = (key: string, daysAgo: number, ward = 'Ward B', type: IncidentRow['type'] = 'fall', time = '02:00'): IncidentRow => {
  const at = zoned(addDays(TODAY, -daysAgo), time, TZ);
  return { key, type, ward, shift: shiftOf(at, TZ).shift, harm: 'low', occurredAt: at.toISOString(), sample: true };
};

describe('pattern engine', () => {
  it('finds exactly the two seeded patterns', () => {
    const c = computeCandidates(seedRows(), NOW, TZ);
    expect(c.map((x) => [x.type, x.wards.join('+'), x.shift, x.c14])).toEqual([
      ['fall', 'Ward B', 'night', 4],
      ['med', 'Ward C', 'night', 3],
    ]);
    expect(c[0].c30).toBe(5);
    expect(c[0].bars).toHaveLength(8);
    expect(c[0].days.reduce((a, b) => a + b, 0)).toBe(4);
    expect(templateCopy(c[0]).title).toBe('Falls on Ward B night shifts');
  });
  it('ignores scattered incidents', () => {
    expect(computeCandidates([row('A', 1), row('B', 20), row('C', 40), row('D', 3, 'Ward A')], NOW, TZ)).toEqual([]);
  });
  it('needs a rise over baseline', () => {
    const steady = [1, 4, 8, 15, 19, 23, 29, 33, 37, 41, 45, 49].map((d, i) => row(`S${i}`, d));
    expect(computeCandidates(steady, NOW, TZ)).toEqual([]);
  });
  it('merges cross-ward patterns', () => {
    const rows = [1, 4, 8].map((d) => row(`B${d}`, d)).concat([2, 5, 9].map((d) => row(`C${d}`, d, 'Ward C')));
    const c = computeCandidates(rows, NOW, TZ);
    expect(c).toHaveLength(1);
    expect(c[0].wards).toEqual(['Ward B', 'Ward C']);
    expect(c[0].c14).toBe(6);
    expect(c[0].severity).toBe('critical');
  });
  it('keeps approval and edited text, does not reopen a dismissal on +1', () => {
    const [c] = computeCandidates([1, 4, 8].map((d) => row(`B${d}`, d)), NOW, TZ);
    const first = mergePattern(undefined, c, { ...templateCopy(c), source: 'template' }, NOW.toISOString());
    expect(first.status).toBe('needs-review');
    const approved = { ...first, status: 'in-handovers' as const, approvedBy: 'lead', alertText: 'Edited', alertEdited: true };
    const again = mergePattern(approved, { ...c, c14: 4 }, { ...templateCopy(c), source: 'template' }, NOW.toISOString());
    expect(again.status).toBe('in-handovers');
    expect(again.alertText).toBe('Edited');
    expect(again.approvedBy).toBe('lead');
    const dismissed = { ...first, status: 'dismissed' as const, dismissedCount: 3 };
    expect(mergePattern(dismissed, { ...c, c14: 4 }, null, NOW.toISOString()).status).toBe('dismissed');
    expect(mergePattern(dismissed, { ...c, c14: 5 }, null, NOW.toISOString()).status).toBe('needs-review');
  });
  it('resolves after 14 days below threshold', () => {
    const [c] = computeCandidates([1, 4, 8].map((d) => row(`B${d}`, d)), NOW, TZ);
    const p = mergePattern(undefined, c, { ...templateCopy(c), source: 'template' }, NOW.toISOString());
    const b1 = belowThreshold(p, NOW);
    expect(b1.status).toBe('needs-review');
    expect(belowThreshold(b1, new Date(NOW.getTime() + 15 * 86400000)).status).toBe('resolved');
  });
  it('describes time clusters', () => {
    expect(hourCluster([1, 2, 1, 3])).toBe('4 of 4 between 01:00 and 04:00');
    expect(hourCluster([23, 0, 22])).toBe('3 of 3 between 22:00 and 01:00');
  });
});
