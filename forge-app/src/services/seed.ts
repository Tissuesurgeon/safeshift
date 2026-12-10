/** One-click sample ward: patients, a night of notes, tasks and 16 weeks of incident history. Runs as app in a job. */
import type { AppConfig, SsProps } from '../shared/types';
import { textToAdf } from '../lib/adf';
import { shiftOf } from '../lib/clock';
import { requireConfig, saveConfig } from '../lib/config';
import { bulkCreate, deleteIssue, searchJql, transitionTo, type NewIssue } from '../lib/jira';
import { wardLabel } from '../lib/jql';
import { store } from '../lib/kvs';
import { updateJob } from '../lib/queue';
import { addDays, zoned } from '../lib/time';
import { flagFromRules } from './detect';
import {
  allSeedIncidents, sampleDescription, SEED_NOTES, SEED_PATIENTS, SEED_TASKS, stripMarkers, TYPE_LABEL,
} from './seedData';
import { demoClock } from './setup';

const APP = { asApp: true };

export const SEED_STEPS = [
  'Preparing the sample ward',
  `Adding ${SEED_PATIENTS.length} patients`,
  `Writing ${SEED_NOTES.length} night notes`,
  `Adding ${SEED_TASKS.length} tasks`,
  'Adding 16 weeks of incident history',
  'Checking notes for possible incidents',
];

export const UNSEED_STEPS = ['Finding sample issues', 'Deleting sample issues', 'Clearing SafeShift app data'];

const base = (_c: AppConfig, ward: string, shift: 'day' | 'night', kindLabel: string) => [
  'safeshift',
  'ss-sample',
  kindLabel,
  wardLabel(ward),
  `shift-${shift}`,
];

export function buildSeedIssues(config: AppConfig) {
  if (config.clock.mode !== 'demo') throw new Error('demo clock required');
  const tz = config.timezone;
  const shiftDate = config.clock.shiftDate;
  const ward = 'Ward B';
  const mk = (summary: string, labels: string[], props: SsProps, description?: string): NewIssue => ({
    projectId: config.projectId,
    issueTypeId: config.taskTypeId,
    summary,
    labels,
    props: { ...props, sample: true },
    ...(description ? { description: textToAdf(description) } : {}),
  });

  const patients = SEED_PATIENTS.map((p) =>
    mk(
      `Bed ${p.bed} · ${p.initials} · ${p.tags[0] ?? 'Patient'}`,
      base(config, ward, 'night', 'ss-patient'),
      { v: 1, kind: 'patient', ward, shift: 'night', shiftDate, ...p },
      `Sample patient. ${p.why}. Next: ${p.next} (${p.due}).`,
    ),
  );

  const notes = SEED_NOTES.map((n) => {
    const text = stripMarkers(n.text);
    const flag = flagFromRules(text);
    return mk(
      `${n.time} · Bed ${n.bed} · ${n.by}`,
      base(config, ward, 'night', 'ss-note'),
      { v: 1, kind: 'note', ward, shift: 'night', shiftDate, bed: n.bed, initials: n.initials, time: n.time, by: n.by, ...(flag ? { flag } : {}) },
      text,
    );
  });

  const tasks = SEED_TASKS.map((t) =>
    mk(
      `${t.time} · ${t.what} · Bed ${t.bed}`,
      base(config, ward, 'night', 'ss-task'),
      {
        v: 1,
        kind: 'task',
        ward,
        shift: 'night',
        shiftDate,
        bed: t.bed,
        due: t.time,
        nurse: t.who,
        ...(t.done ? { taskState: 'done' as const } : {}),
      },
    ),
  );

  const today = addDays(shiftDate, 1); // the demo "today" (end of the night shift)
  const incidents = allSeedIncidents().map(([daysAgo, time, w, type, harm], idx) => {
    const at = zoned(addDays(today, -daysAgo), time, tz);
    const s = shiftOf(at, tz);
    const bed = String(((idx * 7) % 18) + 1).padStart(2, '0');
    return mk(
      `${TYPE_LABEL[type]} · ${w} · ${s.shift}`,
      base(config, w, s.shift, 'ss-incident'),
      {
        v: 1,
        kind: 'incident',
        ward: w,
        shift: s.shift,
        shiftDate: s.shiftDate,
        bed,
        incident: { type, harm, occurredAt: at.toISOString(), anonymous: false, label: TYPE_LABEL[type], bed },
      },
      sampleDescription(type),
    );
  });

  return { patients, notes, tasks, incidents, doneTaskIdx: SEED_TASKS.map((t, i) => (t.done ? i : -1)).filter((i) => i >= 0) };
}

async function createAll(issues: NewIssue[]): Promise<string[]> {
  const keys: string[] = [];
  for (let i = 0; i < issues.length; i += 50) {
    const r = await bulkCreate(issues.slice(i, i + 50), APP);
    keys.push(...r.created.map((c) => c.key));
    if (r.errors) console.warn(`[safeshift] seed: ${r.errors} issues failed to create`);
  }
  return keys;
}

export async function runSeed(jobId: string): Promise<{ counts: Record<string, number> }> {
  let config = await requireConfig();
  const steps = SEED_STEPS.map((label) => ({ label, state: 'pending' as 'pending' | 'active' | 'done' }));
  const mark = async (i: number, progress: number) => {
    steps.forEach((s, k) => (s.state = k < i ? 'done' : k === i ? 'active' : 'pending'));
    await updateJob(jobId, { status: 'running', progress, steps: [...steps] });
  };

  await mark(0, 0.02);
  // Idempotent: remove any previous sample data first.
  await deleteSample(config, () => Promise.resolve());
  // Pin the demo date at seed time so the ward looks the same whenever a judge opens it.
  // The sample ward always uses the demo clock (setup can switch to live afterwards).
  config = await saveConfig({ ...config, clock: demoClock(config.timezone) });
  const data = buildSeedIssues(config);

  await mark(1, 0.1);
  const pk = await createAll(data.patients);
  await mark(2, 0.25);
  const nk = await createAll(data.notes);
  await mark(3, 0.4);
  const tk = await createAll(data.tasks);
  // Transition done tasks (best effort; the property already says done).
  await Promise.all(data.doneTaskIdx.map((i) => (tk[i] ? transitionTo(tk[i], 'done', APP).catch(() => false) : false)));
  await mark(4, 0.55);
  const ik: string[] = [];
  for (let i = 0; i < data.incidents.length; i += 50) {
    ik.push(...(await createAll(data.incidents.slice(i, i + 50))));
    await updateJob(jobId, { progress: 0.55 + 0.35 * Math.min(1, (i + 50) / data.incidents.length) });
  }
  await mark(5, 0.95);
  const flagged = data.notes.filter((n) => n.props.flag).length;
  config = await saveConfig({ ...config, seededAt: new Date().toISOString() });

  const counts = { patients: pk.length, notes: nk.length, tasks: tk.length, incidents: ik.length, flagged };
  console.log(`[safeshift] seed done ${JSON.stringify(counts)}`);
  steps.forEach((s) => (s.state = 'done'));
  await updateJob(jobId, { status: 'done', progress: 1, steps: [...steps], result: { counts } });
  return { counts };
}

async function deleteSample(_config: AppConfig, onProgress: (done: number, total: number) => Promise<void>) {
  const issues = await searchJql(`labels = "ss-sample" AND labels = "safeshift" ORDER BY created ASC`, ['labels'], APP, 2000);
  let done = 0;
  for (let i = 0; i < issues.length; i += 8) {
    await Promise.all(issues.slice(i, i + 8).map((x) => deleteIssue(x.key, APP).catch(() => undefined)));
    done = Math.min(issues.length, i + 8);
    await onProgress(done, issues.length);
  }
  return issues.length;
}

export async function clearAppData() {
  for (const prefix of ['pattern:', 'handover:', 'read:', 'feedback:', 'cache:', 'lock:']) {
    const rows = await store.list<unknown>(prefix, 2000);
    for (const r of rows) await store.del(r.key);
  }
}

export async function runUnseed(jobId: string): Promise<{ deleted: number }> {
  const config = await requireConfig();
  const steps = UNSEED_STEPS.map((label, i) => ({ label, state: (i === 0 ? 'active' : 'pending') as 'pending' | 'active' | 'done' }));
  await updateJob(jobId, { status: 'running', progress: 0.05, steps });
  const deleted = await deleteSample(config, async (done, total) => {
    steps[0].state = 'done';
    steps[1].state = 'active';
    await updateJob(jobId, { progress: 0.1 + 0.8 * (done / Math.max(1, total)), steps: [...steps] });
  });
  steps[0].state = 'done';
  steps[1].state = 'done';
  steps[2].state = 'active';
  await updateJob(jobId, { progress: 0.92, steps: [...steps] });
  await clearAppData();
  const { seededAt: _drop, ...rest } = config;
  void _drop;
  await saveConfig(rest as AppConfig);
  steps[2].state = 'done';
  await updateJob(jobId, { status: 'done', progress: 1, steps: [...steps], result: { deleted } });
  console.log(`[safeshift] unseed done deleted=${deleted}`);
  return { deleted };
}

