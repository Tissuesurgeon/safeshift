import { describe, expect, it, vi } from 'vitest';
vi.mock('@forge/kvs', () => ({ kvs: {}, WhereConditions: {} }));
vi.mock('@forge/events', () => ({ Queue: class {} }));
vi.mock('@forge/llm', () => ({ chat: vi.fn(), list: vi.fn() }));
vi.mock('@forge/api', () => ({ default: {}, route: () => ({}) }));
import { looksLikeIdentifier, markPhrase, readiness, taskState, toNote, toTask, BED_RE, INITIALS_RE } from '../src/services/mapping';
import { validateNoteInput } from '../src/services/notes';
import { SEED_NOTES, stripMarkers } from '../src/services/seedData';
import type { SsProps } from '../src/shared/types';

const note = (props: Partial<SsProps>, description: string) => ({
  key: 'WARD-1', description, props: { v: 1, kind: 'note', ward: 'Ward B', shift: 'night', shiftDate: '2026-11-13', bed: '07', initials: 'M.A.', time: '02:14', ...props } as SsProps,
});

describe('identifier guard', () => {
  it.each([
    'Mrs Mensah fell at 02:00',
    'DOB 12/03/1950',
    'born in 1950',
    'NHS number 4857773456',
    'Hospital no 123456',
    'date of birth unknown',
    'Seen on 03/11/2026',
  ])('rejects "%s"', (t) => expect(looksLikeIdentifier(t)).toBe(true));
  it.each(['Bed 07 M.A. found on floor at 02:10', 'BG 14.2, now 9.8', 'Dr informed, neuro obs hourly', 'NEWS2 3 → 6'])('allows "%s"', (t) =>
    expect(looksLikeIdentifier(t)).toBe(false),
  );
  it('accepts every seeded note', () => {
    for (const n of SEED_NOTES) expect(looksLikeIdentifier(stripMarkers(n.text))).toBe(false);
  });
  it('validates bed and initials', () => {
    expect(BED_RE.test('07')).toBe(true);
    expect(BED_RE.test('Bed seven')).toBe(false);
    expect(INITIALS_RE.test('M.A.')).toBe(true);
    expect(INITIALS_RE.test('Mary')).toBe(false);
    expect(validateNoteInput({ bed: 'bed 7', initials: 'm.a.', text: 'Settled' })).toMatchObject({ bed: '7', initials: 'M.A.' });
    expect(() => validateNoteInput({ bed: '07', initials: 'M.A.', text: 'Mrs Mensah settled' })).toThrow(/bed \+ initials/);
    expect(() => validateNoteInput({ bed: '07', initials: 'M.A.', text: 'ok note', time: '25:00' })).toThrow();
  });
});

describe('DTO mapping', () => {
  it('marks the flagged phrase only when it is a substring', () => {
    expect(markPhrase('found on the floor at 02:10', 'on the floor')).toBe('found {on the floor} at 02:10');
    expect(markPhrase('found {x} here', 'missing')).toBe('found x here');
  });
  it('hides the phrase on dismissed flags', () => {
    const flag = { kind: 'fall', label: 'Possible fall', type: 'Fall', confidence: 90, phrase: 'on the floor', status: 'dismissed', source: 'rules' } as const;
    expect(toNote(note({ flag }, 'found on the floor')).text).toBe('found on the floor');
    expect(toNote(note({ flag: { ...flag, status: 'open' } }, 'found on the floor')).text).toBe('found {on the floor}');
  });
  it('computes task state in night-shift order', () => {
    expect(taskState('06:00', false, '06:18', 'night')).toBe('overdue');
    expect(taskState('07:00', false, '06:18', 'night')).toBe('due');
    expect(taskState('22:40', false, '22:00', 'night')).toBe('due');
    expect(taskState('02:00', false, '23:00', 'night')).toBe('next');
    expect(taskState('02:00', true, '06:18', 'night')).toBe('done');
    const t = toTask({ key: 'T1', summary: '06:00 · IV antibiotics · Bed 03', props: { v: 1, kind: 'task', ward: 'Ward B', shift: 'night', shiftDate: 'x', due: '06:00', bed: '03' } as SsProps }, '06:18', 'night');
    expect(t).toMatchObject({ what: 'IV antibiotics', state: 'overdue', done: false });
  });
  it('computes readiness', () => {
    expect(readiness([], [])).toBe(100);
    const open = toNote(note({ flag: { kind: 'fall', label: 'x', type: 'x', confidence: 1, phrase: '', status: 'open', source: 'rules' } }, 't'));
    const fine = toNote(note({}, 't'));
    expect(readiness([open, fine], [])).toBe(50);
  });
});

import { assessRequestType } from '../src/lib/jsm';

describe('assessRequestType', () => {
  const f = (fieldId: string, required = false) => ({ fieldId, name: fieldId, required });
  it('accepts summary + description only', () => {
    expect(assessRequestType([f('summary', true), f('description', true), f('attachment')]).usable).toBe(true);
  });
  it('rejects a type with no fields (JSM returns 400)', () => {
    expect(assessRequestType([])).toMatchObject({ usable: false, missing: ['summary', 'description'] });
  });
  it('rejects a type without description', () => {
    expect(assessRequestType([f('summary', true)])).toMatchObject({ usable: false, missing: ['description'] });
  });
  it('rejects extra required fields', () => {
    expect(assessRequestType([f('summary', true), f('description', true), f('customfield_1', true)])).toMatchObject({ usable: false, extra: ['customfield_1'] });
  });
});
