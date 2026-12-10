/** The shift bundle: everything the overview + notes screens need, in one call. */
import type { AppConfig, MeDTO, ShiftBundle, ShiftName, SsProps, StaffMember, Ward } from '../shared/types';
import { adfToText } from '../lib/adf';
import { currentShift } from '../lib/clock';
import { requireConfig, resolveWard } from '../lib/config';
import { myself, propsOf, searchJql, type JiraIssue, type Who } from '../lib/jira';
import { q, wardLabel } from '../lib/jql';
import {
  buildKpis, isReviewed, readiness, sortNotes, sortTasks, toNote, toPatient, toTask, type IssueLike,
} from './mapping';
import { deterministicSummary } from './summary';
import { alertsFor } from './alerts';

export function toIssueLike(i: JiraIssue): IssueLike | undefined {
  const props = propsOf(i);
  if (!props || props.v !== 1) return undefined;
  return {
    key: i.key,
    summary: i.fields.summary,
    description: adfToText(i.fields.description),
    statusCategory: i.fields.status?.statusCategory?.key,
    props,
  };
}

export interface WardItems {
  patients: IssueLike[];
  notes: IssueLike[];
  tasks: IssueLike[];
}

/** Loads patients (current), notes and tasks (this shift) for a ward. Selection by labels (instantly indexed). */
export async function loadWardItems(
  config: AppConfig,
  ward: Ward,
  shift: { shift: ShiftName; shiftDate: string },
  who: Who = {},
): Promise<WardItems> {
  const jql =
    `project = ${q(config.projectKey)} AND labels = "safeshift" AND labels = ${q(wardLabel(ward.name))} ` +
    `AND labels in ("ss-patient", "ss-note", "ss-task") ORDER BY created ASC`;
  const issues = await searchJql(jql, ['summary', 'description', 'labels', 'status'], who, 500);
  const items = issues.map(toIssueLike).filter((x): x is IssueLike => !!x);
  const inShift = (p: SsProps) => p.shiftDate === shift.shiftDate && p.shift === shift.shift;
  return {
    patients: items.filter((i) => i.props.kind === 'patient'),
    notes: items.filter((i) => i.props.kind === 'note' && inShift(i.props)),
    tasks: items.filter((i) => i.props.kind === 'task' && inShift(i.props)),
  };
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '??';
  const first = parts[0][0] ?? '?';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : parts[0][1] ?? '';
  return `${first}${last}`.toUpperCase();
}

export async function getMe(config: AppConfig): Promise<MeDTO> {
  const m = await myself();
  const name = m.displayName || 'Nurse';
  const parts = name.trim().split(/\s+/);
  return {
    accountId: m.accountId,
    name: parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : name,
    first: parts[0],
    initials: initialsOf(name),
    isSafetyLead: config.safetyLeads.includes(m.accountId),
  };
}

export function staffMap(config: AppConfig, me?: MeDTO): Record<string, StaffMember> {
  const map: Record<string, StaffMember> = Object.fromEntries(config.staff.map((s) => [s.id, s]));
  if (me && !map[me.initials]) {
    map[me.initials] = { id: me.initials, name: me.name, role: me.isSafetyLead ? 'Safety lead' : 'Staff nurse', hue: 162 };
  }
  return map;
}

export async function getShiftBundle(input: { ward?: string; shiftDate?: string }, who: Who = {}): Promise<ShiftBundle> {
  const config = await requireConfig();
  const ward = resolveWard(config, input.ward);
  const clock = currentShift(config);
  const shiftDate = typeof input.shiftDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.shiftDate) ? input.shiftDate : clock.shiftDate;
  const shift = clock.shift;

  const [items, me, alerts] = await Promise.all([
    loadWardItems(config, ward, { shift, shiftDate }, who),
    getMe(config),
    alertsFor(config, { ward: ward.name, shift }).catch(() => []),
  ]);

  const patients = items.patients.map(toPatient).sort((a, b) => b.score - a.score);
  const notes = sortNotes(items.notes.map(toNote), shift);
  const tasks = sortTasks(items.tasks.map((t) => toTask(t, clock.nowHHMM, shift)), shift);
  const flagsLeft = notes.filter((n) => n.flag?.status === 'open').length;
  const watchCount = patients.filter((p) => p.risk === 'critical' || p.risk === 'high').length;
  const detection = notes.some((n) => n.flag?.source === 'llm') ? 'llm' : notes.some((n) => n.flag) ? 'rules' : 'none';

  return {
    header: {
      ward: ward.name,
      wardType: ward.type,
      shift: shift === 'night' ? 'Night shift' : 'Day shift',
      shiftDate,
      dates: clock.dates,
      now: clock.nowHHMM,
      handoverAt: clock.handoverAt,
      minutesLeft: clock.minutesLeft,
      totalPatients: patients.length,
      watchCount,
      notesTotal: notes.length,
      notesReviewed: notes.filter(isReviewed).length,
      tasksDone: tasks.filter((t) => t.done).length,
      tasksTotal: tasks.length,
      readinessPct: readiness(notes, tasks),
      flagsLeft,
      demo: clock.mode === 'demo',
    },
    patients,
    notes,
    tasks,
    kpis: buildKpis({ patients, notes, tasks, now: clock.nowHHMM, shift }),
    me,
    staff: staffMap(config, me),
    wards: config.wards,
    summary: deterministicSummary({ patients, notes, tasks }),
    alerts,
    sample: !!config.seededAt,
    detection,
    incidentMode: config.incidentMode,
  };
}
