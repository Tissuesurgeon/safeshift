/**
 * Handover drafting. Runs inside the async job (as app). The job only drafts; publishing is a user action.
 * LLM writes "patients to watch" cards; a template fallback always works.
 */
import type {
  AppConfig, DocRow, HandoverDraft, HandoverSection, NoteDTO, PatientDTO, ShiftName, SsProps, TaskDTO, WatchCard,
} from '../shared/types';
import { currentShift } from '../lib/clock';
import { requireConfig, resolveWard } from '../lib/config';
import { searchJql, type Who } from '../lib/jira';
import { q, wardLabel } from '../lib/jql';
import { keys, store } from '../lib/kvs';
import { chatJson, isObj, str } from '../lib/llm';
import { updateJob } from '../lib/queue';
import { addDays, fmtShort } from '../lib/time';
import { alertsFor } from './alerts';
import { sortNotes, sortTasks, toNote, toPatient, toTask } from './mapping';
import { TYPE_LABEL } from './seedData';
import { loadWardItems } from './ward';

export const HANDOVER_STEP_COUNT = 5;

export function handoverSteps(n: { notes: number; tasks: number }): string[] {
  return [
    `Reading ${n.notes} shift notes`,
    `Checking ${n.tasks} tasks`,
    'Looking for safety alerts',
    'Writing patients to watch',
    'Ready for your review',
  ];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Handover · Ward B · Night · 13→14 Nov 2026" */
export function handoverTitle(ward: string, shift: ShiftName, shiftDate: string): string {
  const [y, m, d] = shiftDate.split('-').map(Number);
  if (shift === 'day') return `Handover · ${ward} · Day · ${d} ${MONTHS[m - 1]} ${y}`;
  const next = addDays(shiftDate, 1);
  const [y2, m2, d2] = next.split('-').map(Number);
  const range = m === m2 ? `${d}→${d2} ${MONTHS[m - 1]} ${y2}` : `${d} ${MONTHS[m - 1]}→${d2} ${MONTHS[m2 - 1]} ${y2}`;
  return `Handover · ${ward} · Night · ${range}`;
}

const words = (s: string, max: number) => {
  const w = s.trim().split(/\s+/);
  return w.length <= max ? s.trim() : `${w.slice(0, max).join(' ')}…`;
};

export function watchList(patients: PatientDTO[], notes: NoteDTO[]): PatientDTO[] {
  const flaggedBeds = new Set(notes.filter((n) => n.flag && n.flag.status !== 'dismissed').map((n) => n.bed));
  return patients.filter((p) => p.risk === 'critical' || p.risk === 'high' || flaggedBeds.has(p.bed)).slice(0, 8);
}

export function templateCards(watch: PatientDTO[], notes: NoteDTO[]): WatchCard[] {
  return watch.map((p) => {
    const flag = notes.find((n) => n.bed === p.bed && n.flag && n.flag.status !== 'dismissed')?.flag;
    const summary = flag ? `${flag.type} overnight. ${p.why}` : p.why;
    const next = p.next ? `${p.next}${p.due ? ` at ${p.due}` : ''}` : 'Review on the morning round';
    return { bed: p.bed, initials: p.initials, risk: p.risk, summary: words(summary, 25), action: words(next, 12) };
  });
}

export function taskRows(tasks: TaskDTO[]): DocRow[] {
  return tasks
    .filter((t) => !t.done)
    .map((t) => ({ key: t.key, what: `${t.what}${t.bed ? ` · Bed ${t.bed}` : ''}`, status: t.state === 'overdue' ? 'Overdue' : `Due ${t.time}` }));
}

const CARD_SYSTEM = `You write nursing shift handovers. Be factual, brief, and clinical. Use bed numbers and initials only. Never invent observations not in the notes. Put the action first for anything time-critical.
For each patient given, write "summary" (at most 25 words: what matters for the next shift) and "action" (at most 12 words, starts with a verb).
Reply with JSON only: {"cards":[{"bed":"07","summary":"…","action":"…"}]}`;

async function llmCards(watch: PatientDTO[], notes: NoteDTO[], timeoutMs = 45000): Promise<WatchCard[] | null> {
  if (!watch.length) return [];
  const beds = new Set(watch.map((p) => p.bed));
  const lines = watch.map((p) => {
    const ns = notes.filter((n) => n.bed === p.bed).map((n) => `  ${n.time} ${n.text.replace(/[{}]/g, '')}`).join('\n');
    return `Bed ${p.bed} (${p.initials}), risk ${p.risk}, NEWS2 ${p.news2}. Why: ${p.why}. Next: ${p.next} ${p.due}\n${ns || '  (no notes)'}`;
  });
  const r = await chatJson({
    system: CARD_SYSTEM,
    user: lines.join('\n\n').slice(0, 9000),
    validate: (x) => {
      if (!isObj(x) || !Array.isArray(x.cards)) return null;
      const out: { bed: string; summary: string; action: string }[] = [];
      for (const c of x.cards) {
        if (!isObj(c)) continue;
        const bed = String(c.bed ?? '').replace(/^bed\s*/i, '').trim();
        const summary = str(c.summary, 240);
        const action = str(c.action, 120);
        if (beds.has(bed) && summary && action && !out.some((o) => o.bed === bed)) out.push({ bed, summary, action });
      }
      return out.length ? out : null;
    },
    maxTokens: 1200,
    timeoutMs,
    prefer: 'sonnet',
    tag: 'handover',
  });
  if (!r.ok) return null;
  const tpl = templateCards(watch, notes);
  return watch.map((p, i) => {
    const c = r.data.find((x) => x.bed === p.bed);
    return c ? { bed: p.bed, initials: p.initials, risk: p.risk, summary: words(c.summary, 25), action: words(c.action, 12) } : tpl[i];
  });
}

async function shiftIncidents(config: AppConfig, ward: string, shift: ShiftName, shiftDate: string, who: Who): Promise<DocRow[]> {
  const issues = await searchJql(
    `labels = "safeshift" AND labels = "ss-incident" AND labels = ${q(wardLabel(ward))} ORDER BY created ASC`,
    ['summary', 'labels'],
    who,
    200,
  );
  return issues
    .filter((i) => {
      const p = i.properties?.safeshift as SsProps | undefined;
      return p?.shiftDate === shiftDate && p.shift === shift && !!p.incident?.noteKey;
    })
    .map((i) => {
      const p = i.properties!.safeshift as SsProps;
      return { key: i.key, what: `${p.incident?.label ?? TYPE_LABEL[p.incident!.type]} · Bed ${p.bed ?? '?'}`, status: 'Sent' };
    });
}

type Progress = (step: number, partial: HandoverSection[], extra?: { steps?: string[] }) => Promise<void>;

export async function buildDraft(
  input: { ward?: string; shiftDate?: string; draftId: string; llmTimeoutMs?: number },
  onProgress: Progress = async () => undefined,
  who: Who = { asApp: true },
): Promise<HandoverDraft> {
  const config = await requireConfig();
  const ward = resolveWard(config, input.ward);
  const clock = currentShift(config);
  const shift = clock.shift;
  const shiftDate = input.shiftDate && /^\d{4}-\d{2}-\d{2}$/.test(input.shiftDate) ? input.shiftDate : clock.shiftDate;

  const items = await loadWardItems(config, ward, { shift, shiftDate }, who);
  const patients = items.patients.map(toPatient).sort((a, b) => b.score - a.score);
  const notes = sortNotes(items.notes.map(toNote), shift);
  const tasks = sortTasks(items.tasks.map((t) => toTask(t, clock.nowHHMM, shift)), shift);
  const steps = handoverSteps({ notes: notes.length, tasks: tasks.length });
  const sections: HandoverSection[] = [];
  await onProgress(1, [], { steps });

  const rows = taskRows(tasks);
  const incidents = await shiftIncidents(config, ward.name, shift, shiftDate, who).catch(() => []);
  await onProgress(2, sections);

  const alerts = await alertsFor(config, { ward: ward.name, shift }).catch(() => []);
  for (const a of alerts) {
    sections.push({ kind: 'alert', title: 'Safety alert', icon: 'siren', lead: `${a.headline} ${a.rest}.`, body: `${a.body}${a.approvedBy ? ` (Approved by ${a.approvedBy}, safety lead.)` : ''}` });
  }
  await onProgress(3, sections);

  const watch = watchList(patients, notes);
  const ai = await llmCards(watch, notes, input.llmTimeoutMs);
  const cards = ai ?? templateCards(watch, notes);
  if (cards.length) sections.push({ kind: 'cards', title: 'Patients to watch', icon: 'eye', cards });
  if (rows.length) sections.push({ kind: 'rows', title: 'Tasks for the day team', icon: 'list-todo', rows });
  if (incidents.length) sections.push({ kind: 'rows', title: 'Incidents reported this shift', icon: 'shield-alert', rows: incidents });
  const others = patients.length - watch.length;
  if (others > 0) {
    sections.push({ kind: 'text', title: 'Everyone else', body: `All other patients (${others}) settled overnight with no new concerns in the notes.` });
  }
  await onProgress(4, sections);

  const handoverAt = shift === 'night' ? '07:00' : '19:00';
  const draft: HandoverDraft = {
    id: input.draftId,
    ward: ward.name,
    shift,
    shiftDate,
    title: `${ward.name} handover`,
    subtitle: shift === 'night' ? 'Night → Day' : 'Day → Night',
    meta: `${shift === 'night' ? `${fmtShort(addDays(shiftDate, 1))}` : fmtShort(shiftDate)} · ${handoverAt} · ${patients.length} patients · from ${notes.length} notes, ${tasks.length} tasks, ${incidents.length} incidents`,
    sections,
    source: ai && ai.length ? 'llm' : 'template',
    createdAt: new Date().toISOString(),
  };
  await store.set(keys.handoverDraft(ward.name, shiftDate), draft);
  return draft;
}

/** Job handler: streams partial sections into job:<id>.result.draft. */
export async function runHandoverJob(body: { jobId: string; ward?: string; shiftDate?: string }) {
  let steps: string[] = handoverSteps({ notes: 0, tasks: 0 });
  const stepState = (k: number) => steps.map((label, i) => ({ label, state: i < k ? 'done' : i === k ? 'active' : 'pending' }) as const);
  await updateJob(body.jobId, { status: 'running', progress: 0.05, steps: stepState(0) });
  const draft = await buildDraft(
    { ward: body.ward, shiftDate: body.shiftDate, draftId: body.jobId },
    async (k, partial, extra) => {
      if (extra?.steps) steps = extra.steps;
      await updateJob(body.jobId, {
        progress: Math.min(0.95, k / HANDOVER_STEP_COUNT),
        steps: stepState(k),
        result: { draft: { sections: partial } },
      });
    },
  );
  await updateJob(body.jobId, {
    status: 'done',
    progress: 1,
    steps: steps.map((label) => ({ label, state: 'done' as const })),
    result: { draft },
  });
  console.log(`[safeshift] handover drafted ${draft.ward} ${draft.shiftDate} sections=${draft.sections.length} source=${draft.source}`);
}
