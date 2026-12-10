import { describe, expect, it, vi } from 'vitest';
vi.mock('@forge/kvs', () => ({ kvs: {}, WhereConditions: {} }));
vi.mock('@forge/events', () => ({ Queue: class {} }));
vi.mock('@forge/llm', () => ({ chat: vi.fn(), list: vi.fn() }));
import { esc, toPlainText, toStorage } from '../src/services/publish';
import { handoverTitle, taskRows, templateCards, watchList } from '../src/services/handover';
import type { HandoverDraft, NoteDTO, PatientDTO, TaskDTO } from '../src/shared/types';

const p = (bed: string, risk: PatientDTO['risk'], why = 'Stable'): PatientDTO => ({
  key: `W-${bed}`, bed, initials: 'A.B.', age: 70, risk, score: 1, news2: 3, why, tags: [], next: 'Obs', due: '07:30', nurse: 'RF',
});

describe('storage format', () => {
  it('escapes markup and ampersands', () => {
    expect(esc('<script>alert(1)</script> & "x"')).toBe('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;x&quot;');
    const d: HandoverDraft = {
      id: 'd', ward: 'Ward B', shift: 'night', shiftDate: '2026-11-13', title: 'Ward B handover', subtitle: 'Night → Day', meta: 'm',
      source: 'llm', createdAt: '',
      sections: [
        { kind: 'cards', title: 'Patients to watch', icon: 'eye', cards: [{ bed: '07', initials: 'M.A.', risk: 'critical', summary: '<b>x</b> & y', action: 'Neuro obs' }] },
        { kind: 'rows', title: 'Tasks', icon: 'list-todo', rows: [{ key: 'WARD-3', what: 'IV abx', status: 'Overdue' }] },
      ],
    };
    const xml = toStorage(d, 'Richard F.', 'https://x.atlassian.net');
    expect(xml).not.toContain('<b>x</b>');
    expect(xml).toContain('&lt;b&gt;x&lt;/b&gt; &amp; y');
    expect(xml).toContain('<ac:parameter ac:name="title">CRITICAL</ac:parameter>');
    expect(xml).toContain('href="https://x.atlassian.net/browse/WARD-3"');
    expect(toPlainText(d)).toContain('Bed 07');
  });
});

describe('template fallback', () => {
  it('builds cards, task rows and the watch list', () => {
    const patients = [p('07', 'critical', 'Fall overnight'), p('03', 'low'), p('15', 'medium')];
    const notes: NoteDTO[] = [{ key: 'N1', time: '04:30', by: 'RF', bed: '15', initials: 'A.B.', text: 'late', flag: { kind: 'med', label: 'Possible med error', type: 'Medication · late dose', confidence: 90, status: 'open' } as NoteDTO['flag'] }];
    const watch = watchList(patients, notes);
    expect(watch.map((x) => x.bed)).toEqual(['07', '15']);
    const cards = templateCards(watch, notes);
    expect(cards[1].summary).toMatch(/^Medication · late dose/);
    expect(cards.every((c) => c.summary.split(/\s+/).length <= 26 && c.action.split(/\s+/).length <= 13)).toBe(true);
    const tasks: TaskDTO[] = [
      { key: 'T1', time: '06:00', what: 'Bloods', bed: '03', who: 'RF', state: 'overdue', done: false },
      { key: 'T2', time: '07:30', what: 'Obs', bed: '07', who: 'RF', state: 'next', done: false },
      { key: 'T3', time: '02:00', what: 'Turn', bed: '07', who: 'RF', state: 'next', done: true },
    ];
    expect(taskRows(tasks).map((r) => r.status)).toEqual(['Overdue', 'Due 07:30']);
  });
  it('formats titles', () => {
    expect(handoverTitle('Ward B', 'night', '2026-11-13')).toBe('Handover · Ward B · Night · 13→14 Nov 2026');
    expect(handoverTitle('Ward B', 'night', '2026-11-30')).toBe('Handover · Ward B · Night · 30 Nov→1 Dec 2026');
    expect(handoverTitle('Ward A', 'day', '2026-11-14')).toBe('Handover · Ward A · Day · 14 Nov 2026');
  });
});
