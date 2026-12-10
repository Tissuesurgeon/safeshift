/** Pure mapping: Jira issue + safeshift property → UI DTOs. No I/O here (unit-tested). */
import type {
  KpiDTO, NoteDTO, PatientDTO, ShiftName, SsProps, TaskDTO, TaskState,
} from '../shared/types';
import { shiftSortKey } from '../lib/time';

export interface IssueLike {
  key: string;
  summary?: string;
  description?: string;
  statusCategory?: string;
  props: SsProps;
}

export function toPatient(i: IssueLike): PatientDTO {
  const p = i.props;
  return {
    key: i.key,
    bed: p.bed ?? '?',
    initials: p.initials ?? '',
    age: p.age ?? 0,
    risk: p.risk ?? 'low',
    score: p.score ?? 0,
    news2: p.news2 ?? 0,
    why: p.why ?? '',
    tags: p.tags ?? [],
    next: p.next ?? '',
    due: p.due ?? '',
    nurse: p.nurse ?? '',
  };
}

/** Re-inserts {curly} markers around the flagged phrase (only when it is an exact substring). */
export function markPhrase(text: string, phrase?: string): string {
  const clean = text.replace(/[{}]/g, '');
  if (!phrase) return clean;
  const i = clean.indexOf(phrase);
  if (i < 0) return clean;
  return `${clean.slice(0, i)}{${phrase}}${clean.slice(i + phrase.length)}`;
}

export function toNote(i: IssueLike): NoteDTO {
  const p = i.props;
  const text = i.description ?? '';
  const f = p.flag;
  const showPhrase = f && f.status !== 'dismissed';
  return {
    key: i.key,
    time: p.time ?? '',
    by: p.by ?? '',
    bed: p.bed ?? '',
    initials: p.initials ?? '',
    text: markPhrase(text, showPhrase ? f?.phrase : undefined),
    ...(f
      ? {
          flag: {
            kind: f.kind,
            label: f.label,
            type: f.type,
            confidence: f.confidence,
            status: f.status,
            incidentKey: f.incidentKey,
            source: f.source,
          },
        }
      : {}),
  };
}

export function taskState(due: string, done: boolean, now: string, shift: ShiftName): TaskState {
  if (done) return 'done';
  const d = shiftSortKey(due, shift);
  const n = shiftSortKey(now, shift);
  if (d < n) return 'overdue';
  if (d - n <= 45) return 'due';
  return 'next';
}

export function toTask(i: IssueLike, now: string, shift: ShiftName): TaskDTO {
  const p = i.props;
  const done = p.taskState === 'done' || i.statusCategory === 'done';
  const what = (i.summary ?? '').replace(/^\d{2}:\d{2} · /, '').replace(/ · Bed [0-9A-Z]+$/, '');
  return {
    key: i.key,
    time: p.due ?? p.time ?? '',
    what: what || 'Task',
    bed: p.bed ?? '',
    who: p.nurse ?? p.by ?? '',
    state: taskState(p.due ?? p.time ?? '00:00', done, now, shift),
    done,
  };
}

export const isReviewed = (n: NoteDTO) => !n.flag || n.flag.status !== 'open';

export function readiness(notes: NoteDTO[], tasks: TaskDTO[]): number {
  const total = notes.length + tasks.length;
  if (!total) return 100;
  const done = notes.filter(isReviewed).length + tasks.filter((t) => t.done).length;
  return Math.round((100 * done) / total);
}

export const sortNotes = (notes: NoteDTO[], shift: ShiftName) =>
  [...notes].sort((a, b) => shiftSortKey(a.time, shift) - shiftSortKey(b.time, shift));

export const sortTasks = (tasks: TaskDTO[], shift: ShiftName) =>
  [...tasks].sort((a, b) => shiftSortKey(a.time, shift) - shiftSortKey(b.time, shift));

/** Cumulative counts of items at 6 points across the shift (for sparklines). */
export function cumulative(times: string[], shift: ShiftName, upTo: string): number[] {
  const end = Math.max(60, shiftSortKey(upTo, shift));
  return Array.from({ length: 6 }, (_, k) => {
    const t = (end * (k + 1)) / 6;
    return times.filter((x) => shiftSortKey(x, shift) <= t).length;
  });
}

export function buildKpis(args: {
  patients: PatientDTO[];
  notes: NoteDTO[];
  tasks: TaskDTO[];
  now: string;
  shift: ShiftName;
}): KpiDTO[] {
  const { patients, notes, tasks, now, shift } = args;
  const watch = patients.filter((p) => p.risk === 'critical' || p.risk === 'high');
  const flagged = notes.filter((n) => n.flag && n.flag.status !== 'dismissed');
  const open = flagged.filter((n) => n.flag?.status === 'open');
  const overdue = tasks.filter((t) => t.state === 'overdue');
  const openTasks = tasks.filter((t) => !t.done);
  return [
    {
      id: 'patients',
      icon: 'bed-double',
      label: 'Patients',
      value: patients.length,
      delta: `${notes.length} notes this shift`,
      tone: 'flat',
      trend: cumulative(notes.map((n) => n.time), shift, now).map((v) => Math.min(patients.length, v)),
      color: 'var(--muted-foreground)',
    },
    {
      id: 'watch',
      icon: 'siren',
      label: 'Need close watch',
      value: watch.length,
      delta: `${patients.filter((p) => p.risk === 'critical').length} critical`,
      tone: watch.length ? 'bad' : 'good',
      trend: [...cumulative(flagged.map((n) => n.time), shift, now).map((v) => Math.max(0, watch.length - flagged.length + v))],
      color: 'var(--sev-critical)',
    },
    {
      id: 'flags',
      icon: 'shield-alert',
      label: 'Possible incidents',
      value: open.length,
      delta: open.length ? `${flagged.length - open.length} of ${flagged.length} checked` : flagged.length ? 'All checked' : 'None found',
      tone: open.length ? 'bad' : 'good',
      trend: cumulative(flagged.map((n) => n.time), shift, now),
      color: 'var(--brand-2)',
    },
    {
      id: 'tasks',
      icon: 'list-todo',
      label: 'Open tasks',
      value: openTasks.length,
      delta: overdue.length ? `${overdue.length} overdue` : 'None overdue',
      tone: overdue.length ? 'bad' : 'good',
      trend: cumulative(tasks.filter((t) => t.done).map((t) => t.time), shift, now).map((v) => tasks.length - v),
      color: 'var(--sev-high)',
    },
  ];
}

/* ---------- identifier guard (beds + initials only) ---------- */

export const BED_RE = /^[0-9A-Z]{1,4}$/;
export const INITIALS_RE = /^([A-Z]\.){1,3}$/;

const IDENTIFIER_PATTERNS: RegExp[] = [
  /\b\d{1,2}[/.-]\d{1,2}[/.-](19|20)?\d{2}\b/, // dates like 12/03/1950
  /\b(DOB|D\.O\.B\.?|date of birth|born( on| in)?)\b/i,
  /\b\d{3}[ -]?\d{3}[ -]?\d{4}\b/, // 10-digit numbers (NHS-style)
  /\b(MRN|NHS|hospital) ?(no\.?|number|#)?:? ?\d{4,}\b/i,
  /\b(Mr|Mrs|Ms|Miss|Mx|Dr)\.? [A-Z][a-z]{2,}/, // "Mrs Mensah"
];

export function looksLikeIdentifier(text: string): boolean {
  return IDENTIFIER_PATTERNS.some((re) => re.test(text));
}
