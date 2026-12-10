import { describe, expect, it } from 'vitest';
import { blockOf, buckets, buildLeadKpis, heatGrid, pctDelta, weekStart, type TrendRow } from '../src/services/trendMath';
import { zoned } from '../src/lib/time';

const TZ = 'Africa/Accra';
const r = (key: string, date: string, time: string, type: TrendRow['type'] = 'fall', ward = 'Ward B', harm = 'low'): TrendRow => ({
  key, type, ward, shift: 'night', harm, occurredAt: zoned(date, time, TZ).toISOString(),
});

describe('trendMath', () => {
  it('maps hours to 4-hour blocks around midnight', () => {
    expect(blockOf(7)).toBe(0);
    expect(blockOf(10)).toBe(0);
    expect(blockOf(19)).toBe(3);
    expect(blockOf(23)).toBe(4);
    expect(blockOf(0)).toBe(4);
    expect(blockOf(2)).toBe(4);
    expect(blockOf(3)).toBe(5);
    expect(blockOf(6)).toBe(5);
  });
  it('heat grid puts 23:30 in 23–03 and 03:10 in 03–07', () => {
    const g = heatGrid([r('A', '2026-11-10', '23:30'), r('B', '2026-11-11', '03:10')], ['Ward A', 'Ward B'], TZ);
    expect(g.values[1]).toEqual([0, 0, 0, 0, 1, 1]);
    expect(g.values[0]).toEqual([0, 0, 0, 0, 0, 0]);
  });
  it('buckets weeks from Monday across a month boundary', () => {
    expect(weekStart('2026-12-02')).toBe('2026-11-30');
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
    expect(weekStart('2026-11-29')).toBe('2026-11-23');
    const now = zoned('2026-12-02', '06:18', TZ);
    const w = buckets([r('A', '2026-11-29', '02:00'), r('B', '2026-12-01', '02:00', 'med')], '8w', now, TZ);
    expect(w).toHaveLength(8);
    expect(w[7]).toMatchObject({ week: 'Nov 30', falls: 0, medication: 1 });
    expect(w[6]).toMatchObject({ week: 'Nov 23', falls: 1 });
    expect(buckets([], '7d', now, TZ)).toHaveLength(7);
    expect(buckets([], '30d', now, TZ)).toHaveLength(5);
  });
  it('computes KPI deltas and handles empty input', () => {
    expect(pctDelta(69, 50)).toBe('+38% vs previous 8');
    expect(pctDelta(5, 10)).toBe('−50% vs previous 8');
    expect(pctDelta(0, 0)).toBe('No change vs previous 8');
    const k = buildLeadKpis({ rows: [], now: new Date(), patterns: [] });
    expect(k.map((x) => x.value)).toEqual([0, 0, 0, 100]);
    expect(k.every((x) => x.trend.length === 8)).toBe(true);
  });
});
