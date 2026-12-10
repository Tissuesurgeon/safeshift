/**
 * Rovo actions (also exposed as MCP tools). Thin wrappers over services; every Jira call runs asUser so the
 * invoking user's permissions apply. Inputs come from an LLM: validated here, never used for authorisation.
 * Each returns { summary, data, links } with a short plain-English summary the agent can relay.
 */
import type { HandoverDraft, NoteDTO } from '../shared/types';
import { requireConfig } from '../lib/config';
import { AppError, toUserError } from '../lib/errors';
import { ISSUE_KEY } from '../lib/jql';
import { listPatterns } from '../services/alerts';
import { scanNotes } from '../services/detect';
import { buildDraft } from '../services/handover';
import { create, issueUrl, prefill, incidentTypeFromLabel } from '../services/incidents';
import { readNote } from '../services/notes';
import { getHandover, publish, toPlainText } from '../services/publish';
import { getWardSafetyTrends } from '../services/trends';
import { getShiftBundle } from '../services/ward';

type Payload = Record<string, unknown> & { context?: { jira?: { issueKey?: string } } };
interface Out {
  summary: string;
  data?: unknown;
  links?: { title: string; url: string }[];
  error?: { code: string; message: string; hint?: string; validValues?: string[] };
}

const EMOJI: Record<string, string> = { critical: '🔴 critical', high: '🟠 high', medium: '🟡 medium', low: '🔵 low' };

function opt(p: Payload, k: string): string | undefined {
  const v = p[k];
  return typeof v === 'string' && v.trim() && v.trim().toLowerCase() !== 'null' ? v.trim().slice(0, 120) : undefined;
}

async function run(name: string, fn: () => Promise<Out>): Promise<Out> {
  const t0 = Date.now();
  try {
    const out = await fn();
    console.log(`[safeshift] action ${name} ok ${Date.now() - t0} ms`);
    return out;
  } catch (e) {
    const u = toUserError(e).error;
    console.warn(`[safeshift] action ${name} failed ${u.code}`);
    return { summary: `${u.message}${u.hint ? ` ${u.hint}` : ''}`, error: u };
  }
}

const sampleNote = (sample: boolean) => (sample ? ' (This is sample data.)' : '');
const plainNote = (n: NoteDTO) => n.text.replace(/[{}]/g, '');

/* ---------------- notes ---------------- */

export const actGetShiftNotes = (p: Payload) =>
  run('get_shift_notes', async () => {
    const b = await getShiftBundle({ ward: opt(p, 'ward'), shiftDate: opt(p, 'shiftDate') });
    const config = await requireConfig();
    const flagged = b.notes.filter((n) => n.flag && n.flag.status !== 'dismissed');
    return {
      summary:
        `${b.header.ward} ${b.header.shift.toLowerCase()} (${b.header.dates}): ${b.notes.length} notes, ${b.header.watchCount} patients to watch, ` +
        `${flagged.length} possible incidents (${b.header.flagsLeft} not yet checked), ${b.tasks.filter((t) => !t.done).length} open tasks.${sampleNote(b.sample)}`,
      data: {
        ward: b.header.ward,
        shift: b.header.shift,
        shiftDate: b.header.shiftDate,
        patientsToWatch: b.patients.filter((x) => x.risk === 'critical' || x.risk === 'high').map((x) => ({ bed: x.bed, initials: x.initials, risk: EMOJI[x.risk], why: x.why })),
        notes: b.notes.map((n) => ({
          key: n.key, time: n.time, bed: n.bed, initials: n.initials, text: plainNote(n),
          flag: n.flag ? { kind: n.flag.kind, label: n.flag.label, status: n.flag.status, incidentKey: n.flag.incidentKey } : undefined,
        })),
        openTasks: b.tasks.filter((t) => !t.done).map((t) => ({ key: t.key, time: t.time, what: t.what, bed: t.bed, status: t.state })),
        sample: b.sample,
      },
      links: b.notes.slice(0, 5).map((n) => ({ title: `${n.key} · Bed ${n.bed} · ${n.time}`, url: issueUrl(config, n.key) })),
    };
  });

export const actReviewShiftNotes = (p: Payload) =>
  run('review_shift_notes', async () => {
    const config = await requireConfig();
    const ward = opt(p, 'ward');
    await scanNotes({ ward });
    const b = await getShiftBundle({ ward });
    const open = b.notes.filter((n) => n.flag?.status === 'open');
    const reported = b.notes.filter((n) => n.flag?.status === 'reported');
    return {
      summary: open.length
        ? `${open.length} ${open.length === 1 ? 'note looks' : 'notes look'} like a possible incident on ${b.header.ward}: ` +
          open.map((n) => `${n.flag!.label} in Bed ${n.bed} at ${n.time} (${n.key})`).join('; ') +
          `.${reported.length ? ` ${reported.length} already reported.` : ''}${sampleNote(b.sample)}`
        : `No unchecked possible incidents on ${b.header.ward} this shift.${reported.length ? ` ${reported.length} already reported.` : ''}`,
      data: {
        open: open.map((n) => ({
          noteKey: n.key, bed: n.bed, initials: n.initials, time: n.time, kind: n.flag!.kind, label: n.flag!.label, type: n.flag!.type,
          confidence: n.flag!.confidence, phrase: /\{([^}]+)\}/.exec(n.text)?.[1], detectedBy: n.flag!.source,
        })),
        reported: reported.map((n) => ({ noteKey: n.key, bed: n.bed, incidentKey: n.flag!.incidentKey })),
        detection: b.detection,
      },
      links: open.map((n) => ({ title: `${n.key} · ${n.flag!.label}`, url: issueUrl(config, n.key) })),
    };
  });

export const actGetPatientSummary = (p: Payload) =>
  run('get_patient_summary', async () => {
    const bed = opt(p, 'bed')?.replace(/^bed\s*/i, '').padStart(2, '0');
    if (!bed || !/^[0-9A-Z]{1,4}$/i.test(bed)) throw new AppError('BAD_INPUT', 'Give a bed number, for example "07".');
    const config = await requireConfig();
    const b = await getShiftBundle({ ward: opt(p, 'ward') });
    const pt = b.patients.find((x) => x.bed.toUpperCase() === bed.toUpperCase());
    if (!pt) {
      throw new AppError('NOT_FOUND', `No patient in Bed ${bed} on ${b.header.ward}.`, undefined, b.patients.map((x) => x.bed));
    }
    const notes = b.notes.filter((n) => n.bed === pt.bed);
    const tasks = b.tasks.filter((t) => t.bed === pt.bed && !t.done);
    return {
      summary: `Bed ${pt.bed} (${pt.initials}) on ${b.header.ward}: ${EMOJI[pt.risk]} risk, NEWS2 ${pt.news2}. ${pt.why} Next: ${pt.next}${pt.due ? ` at ${pt.due}` : ''}.${sampleNote(b.sample)}`,
      data: {
        patient: { key: pt.key, bed: pt.bed, initials: pt.initials, age: pt.age, risk: pt.risk, news2: pt.news2, why: pt.why, tags: pt.tags, next: pt.next, due: pt.due },
        notes: notes.map((n) => ({ key: n.key, time: n.time, text: plainNote(n), flag: n.flag?.label, status: n.flag?.status })),
        openTasks: tasks.map((t) => ({ key: t.key, time: t.time, what: t.what, status: t.state })),
      },
      links: [{ title: `${pt.key} · Bed ${pt.bed}`, url: issueUrl(config, pt.key) }, ...notes.map((n) => ({ title: `${n.key} · ${n.time}`, url: issueUrl(config, n.key) }))],
    };
  });

/* ---------------- incidents ---------------- */

async function noteKeyFrom(p: Payload): Promise<string> {
  const given = opt(p, 'noteKey')?.toUpperCase();
  if (given && ISSUE_KEY.test(given)) return given;
  const ctx = p.context?.jira?.issueKey;
  if (typeof ctx === 'string' && ISSUE_KEY.test(ctx)) return ctx;
  throw new AppError('BAD_INPUT', 'Which note? Give the Jira key of the shift note, for example WARD-7.');
}

const TYPE_WORD: Record<string, string> = { fall: 'Fall · unwitnessed', med: 'Medication · late dose', near: 'Near miss', other: 'Other' };
const HARMS = ['none', 'low', 'moderate', 'severe'];

export const actCreateIncident = (p: Payload) =>
  run('create_incident', async () => {
    const noteKey = await noteKeyFrom(p);
    const { like } = await readNote(noteKey);
    if (like.props.kind !== 'note') throw new AppError('BAD_INPUT', `${noteKey} is not a SafeShift shift note.`);
    const pre = await prefill({ noteKey });
    const confirmed = p.confirmed === true || p.confirmed === 'true';
    if (!confirmed) {
      return {
        summary: `Preview only — nothing was sent. Show these details to the nurse; call again with confirmed=true after they agree. ${pre.type}, ${pre.where}, ${pre.when}, suggested harm ${pre.harm}.${pre.existingKey ? ` Already reported as ${pre.existingKey}.` : ''}`,
        data: {
          preview: true, noteKey, type: pre.type, where: pre.where, when: pre.when, what: pre.what, harm: pre.harm,
          alreadyDone: pre.done.filter((d) => d.checked).map((d) => d.label), patternWarning: pre.patternWarning, existingKey: pre.existingKey,
        },
      };
    }
    const t = opt(p, 'type')?.toLowerCase();
    const type = t ? (TYPE_WORD[t] ?? (t.length > 3 ? t.slice(0, 60) : pre.type)) : pre.type;
    const harmIn = opt(p, 'harm')?.toLowerCase();
    const harm = harmIn && HARMS.includes(harmIn) ? harmIn : pre.harm;
    const r = await create({
      noteKey,
      type,
      incidentType: t && ['fall', 'med', 'near', 'other', 'pressure'].includes(t) ? (t as never) : incidentTypeFromLabel(type),
      harm: harm as never,
      what: opt(p, 'description') ?? pre.what,
      when: pre.when,
      where: pre.where,
      done: pre.done,
      anonymous: p.anonymous === true || p.anonymous === 'true',
    });
    return {
      summary: r.duplicate
        ? `That note was already reported as ${r.key}; no duplicate was created.`
        : `Incident ${r.key} created (${type}, harm ${harm}) in ${r.mode === 'jsm' ? 'Jira Service Management' : 'Jira'} and linked to ${noteKey}.${r.note ? ` ${r.note}.` : ''}`,
      data: { key: r.key, mode: r.mode, duplicate: r.duplicate, type, harm, noteKey, patternWarning: pre.patternWarning },
      links: [{ title: r.key, url: r.url }],
    };
  });

/* ---------------- handover ---------------- */

function draftText(d: HandoverDraft) {
  return toPlainText(d);
}

export const actDraftHandover = (p: Payload) =>
  run('draft_handover', async () => {
    const d = await buildDraft({ ward: opt(p, 'ward'), shiftDate: opt(p, 'shiftDate'), draftId: `rovo-${Date.now().toString(36)}`, llmTimeoutMs: 30000 }, undefined, {});
    return {
      summary: `Draft handover for ${d.ward} (${d.subtitle}) is ready with ${d.sections.length} sections. Show it to the nurse; publish only when they ask.`,
      data: { ward: d.ward, shiftDate: d.shiftDate, source: d.source, text: draftText(d), sections: d.sections },
    };
  });

export const actPublishHandover = (p: Payload) =>
  run('publish_handover', async () => {
    const r = await publish({ ward: opt(p, 'ward'), shiftDate: opt(p, 'shiftDate') });
    return {
      summary: r.url ? `Published "${r.title}" to Confluence (version ${r.version}).` : `Saved "${r.title}" in SafeShift (Confluence isn't connected).`,
      data: { title: r.title, url: r.url, version: r.version, inApp: r.inApp },
      links: r.url ? [{ title: r.title, url: r.url }] : [],
    };
  });

export const actGetHandover = (p: Payload) =>
  run('get_handover', async () => {
    const h = await getHandover({ ward: opt(p, 'ward'), shiftDate: opt(p, 'shiftDate') });
    if (!h.published) {
      return {
        summary: h.draft ? 'There is a draft but it has not been published yet.' : 'No handover has been written for this shift yet.',
        data: { published: false, draft: h.draft ? draftText(h.draft) : null },
      };
    }
    const pub = h.published;
    return {
      summary: `"${pub.title}" was published by ${pub.publishedByName}.`,
      data: { title: pub.title, url: pub.url, publishedAt: pub.publishedAt, text: pub.text },
      links: pub.url ? [{ title: pub.title, url: pub.url }] : [],
    };
  });

/* ---------------- trends & patterns ---------------- */

export const actGetWardSafetyTrends = (p: Payload) =>
  run('get_ward_safety_trends', async () => {
    const t = await getWardSafetyTrends({ ward: opt(p, 'ward'), days: p.days });
    const top = t.hotspots[0];
    return {
      summary:
        `${t.total} incidents on ${t.ward} in the last ${t.days} days (${t.byShift.night} at night, ${t.byShift.day} by day).` +
        (top ? ` Biggest hotspot: ${top.label} (${top.count}).` : '') +
        sampleNote(t.sample),
      data: t,
    };
  });

export const actListSafetyPatterns = (p: Payload) =>
  run('list_safety_patterns', async () => {
    const status = opt(p, 'status');
    const all = (await listPatterns()).filter((x) => x.status !== 'dismissed' && x.status !== 'resolved');
    const rows = status ? all.filter((x) => x.status === status) : all;
    return {
      summary: rows.length
        ? `${rows.length} safety ${rows.length === 1 ? 'pattern' : 'patterns'}: ` +
          rows.map((x) => `${x.title} (${x.count} in 14 days, ${x.status.replace('-', ' ')})`).join('; ') +
          '. Only a safety lead can approve a pattern, in the SafeShift app.'
        : 'No safety patterns right now.',
      data: rows.map((x) => ({ id: x.id, title: x.title, status: x.status, severity: x.severity, wards: x.wards, shift: x.shift, count14d: x.count, count30d: x.c30, baseline: x.baseline, detail: x.detail })),
    };
  });

