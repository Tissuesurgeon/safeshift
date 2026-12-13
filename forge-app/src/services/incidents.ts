/**
 * One-tap incidents: prefill from a note (LLM + template fallback) and create in JSM (fallback: Jira issue).
 * Human in the loop: nothing is sent until the nurse presses Send.
 * Anonymous reports are created as the app and the reporter's accountId is never stored or logged.
 */
import type {
  AppConfig, Flag, FlagKind, Harm, IncidentInput, IncidentPrefill, IncidentResult, IncidentType, SsProps,
} from '../shared/types';
import { textToAdf } from '../lib/adf';
import { nowFor, shiftTimeToDate } from '../lib/clock';
import { requireConfig } from '../lib/config';
import { AppError, HttpError } from '../lib/errors';
import { addLabels, createIssue, linkIssues, searchJql, setProperty, type Who } from '../lib/jira';
import { assertKey, q, wardLabel } from '../lib/jql';
import { assessRequestType, createRequest, requestTypeFields, requestTypeProblem } from '../lib/jsm';
import { keys, store } from '../lib/kvs';
import { chatJson, isObj, str } from '../lib/llm';
import { fmtShort, localParts } from '../lib/time';
import { flagFromRules } from './detect';
import { readNote } from './notes';
import { TYPE_LABEL } from './seedData';
import { listPatterns } from './alerts';
import { startJob } from '../lib/queue';
import { withLock } from '../lib/lock';
import { looksLikeIdentifier } from './mapping';

export const KIND_TO_TYPE: Record<FlagKind, IncidentType> = { fall: 'fall', med: 'med', near: 'near' };

export function incidentTypeFromLabel(label: string): IncidentType {
  const l = label.toLowerCase();
  if (l.startsWith('fall')) return 'fall';
  if (l.startsWith('med')) return 'med';
  if (l.startsWith('near')) return 'near';
  if (l.startsWith('pressure')) return 'pressure';
  return 'other';
}

const DONE_RULES: { label: string; re: RegExp; kinds: FlagKind[] }[] = [
  { label: 'Doctor informed', re: /\b(doctor|dr|medic|registrar|SHO|FY\d)\b[^.]*\b(informed|aware|called|reviewed|told)\b|\b(informed|called) (the )?(doctor|dr)\b/i, kinds: ['fall', 'med'] },
  { label: 'Neuro obs started (hourly)', re: /\bneuro ?obs\b/i, kinds: ['fall'] },
  { label: 'Family told', re: /\b(family|relatives?|next of kin|NOK)\b[^.]*\b(called|told|informed|aware)\b/i, kinds: ['fall', 'near'] },
  { label: 'Blood glucose rechecked', re: /\b(BG|blood glucose|CBG)\b[^.]*\brecheck/i, kinds: ['med'] },
  { label: 'Patient told', re: /\bpatient (told|informed|aware)\b/i, kinds: ['med'] },
  { label: 'Outreach team reviewed', re: /\boutreach\b/i, kinds: [] },
  { label: 'Bed lowered', re: /\bbed (at |to )?(its )?low(est)?\b|\blowered the bed\b/i, kinds: ['near'] },
  { label: '1:1 requested', re: /\b1:1\b[^.]*\b(requested|arranged|in place)\b/i, kinds: ['near'] },
];

export function extractDone(text: string, kind: FlagKind | 'other'): { label: string; checked: boolean }[] {
  const out: { label: string; checked: boolean }[] = [];
  for (const r of DONE_RULES) {
    const hit = r.re.test(text);
    if (hit || (kind !== 'other' && r.kinds.includes(kind))) out.push({ label: r.label, checked: hit });
  }
  return out.slice(0, 4);
}

export function suggestHarm(text: string): Harm {
  if (/\b(fracture|head injury|transferred to|CT scan|unconscious|surgery)\b/i.test(text)) return 'moderate';
  if (/\b(no (obvious )?injury|no harm|caught in time|nearly|no fall)\b/i.test(text)) {
    return /\b(bruise|graze|skin tear|minor)\b/i.test(text) ? 'low' : 'none';
  }
  if (/\b(bruise|graze|skin tear|minor|BG \d)/i.test(text)) return 'low';
  return 'low';
}

/** Finds the event time in the note ("at 02:10", "given at 23:40") or falls back to the note time. */
export function eventTime(text: string, noteTime: string, kind?: FlagKind): string {
  if (kind === 'med') {
    const due = /\bdue (at )?(\d{1,2}[:.]\d{2})/i.exec(text);
    if (due) return due[2].replace('.', ':').padStart(5, '0');
  }
  const m = /\bat (\d{1,2}[:.]\d{2})\b/i.exec(text);
  return m ? m[1].replace('.', ':').padStart(5, '0') : noteTime;
}

export function templateWhat(args: { text: string; kind: FlagKind | 'other'; type: string; bed: string; time: string }): string {
  const sentences = args.text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .join(' ');
  return `${args.type} reported for Bed ${args.bed} at ${args.time}. ${sentences}`.trim();
}

const PREFILL_SYSTEM = `You help a hospital nurse file a patient-safety incident report from their shift note.
Write "what": 2–3 short factual sentences in plain English: what happened, any injury, what was done. No blame, no speculation, no names (use "the patient"). Never invent facts not in the note.
Suggest "harm": none | low | moderate | severe (none = no harm, low = minor, moderate = needs extra care, severe = lasting harm).
Reply with JSON only: {"what":"…","harm":"none|low|moderate|severe"}`;

const HARMS: Harm[] = ['none', 'low', 'moderate', 'severe'];

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

const PLURAL: Record<IncidentType, string> = { fall: 'fall', med: 'medication incident', near: 'near miss', pressure: 'pressure ulcer', other: 'incident' };

/** Similar incidents on this ward + shift + type in the last 14 days (counts only). */
export async function similarCount(config: AppConfig, where: { ward: string; shift: 'day' | 'night'; type: IncidentType }, who: Who = {}) {
  const since = nowFor(config).getTime() - 14 * 86400000;
  const issues = await searchJql(
    `labels = "safeshift" AND labels = "ss-incident" AND labels = ${q(wardLabel(where.ward))} AND labels = ${q(`shift-${where.shift}`)}`,
    ['labels'],
    who,
    500,
  );
  return issues.filter((i) => {
    const p = i.properties?.safeshift as SsProps | undefined;
    return p?.incident?.type === where.type && new Date(p.incident.occurredAt).getTime() >= since;
  }).length;
}

export async function prefill(input: { noteKey?: unknown }, who: Who = {}): Promise<IncidentPrefill> {
  const noteKey = validKey(input.noteKey);
  const config = await requireConfig();
  const { like } = await readNote(noteKey, who);
  const p = like.props;
  const text = like.description ?? '';
  const flag: Flag | undefined = p.flag ?? flagFromRules(text);
  const kind: FlagKind | 'other' = flag?.kind ?? 'other';
  const incidentType: IncidentType = flag ? KIND_TO_TYPE[flag.kind] : 'other';
  const type = flag?.type ?? 'Other';
  const time = eventTime(text, p.time ?? '00:00', flag?.kind);
  const at = shiftTimeToDate(p.shiftDate, p.shift, time, config.timezone);
  const when = `${fmtShort(localParts(at, config.timezone).date)} · ${time}`;
  const where = `${p.ward} · Bed ${p.bed}`;

  const [llm, similar, patterns] = await Promise.all([
    chatJson({
      system: PREFILL_SYSTEM,
      user: `Incident type: ${type}\nBed: ${p.bed}\nNote: ${text.slice(0, 1500)}`,
      validate: (x) => {
        if (!isObj(x)) return null;
        const what = str(x.what, 800);
        const harm = HARMS.includes(x.harm as Harm) ? (x.harm as Harm) : null;
        return what ? { what, harm } : null;
      },
      maxTokens: 400,
      timeoutMs: 15000,
      prefer: 'haiku',
      tag: 'prefill',
    }),
    similarCount(config, { ward: p.ward, shift: p.shift, type: incidentType }, who).catch(() => 0),
    listPatterns().catch(() => []),
  ]);

  const what = llm.ok ? llm.data.what : templateWhat({ text, kind, type, bed: p.bed ?? '?', time });
  const harm = (llm.ok && llm.data.harm) || suggestHarm(text);
  const pattern = patterns.find(
    (x) => x.type === incidentType && x.wards.includes(p.ward) && x.shift === p.shift && ['in-handovers', 'needs-review'].includes(x.status),
  );
  let patternWarning: string | undefined;
  if (similar >= 1 || pattern) {
    patternWarning = `This would be the ${ordinal(similar + 1)} ${PLURAL[incidentType]} on ${p.ward} ${p.shift === 'night' ? 'nights' : 'days'} in 14 days.`;
    if (pattern) patternWarning += ` It matches the "${pattern.title}" pattern, so the safety lead will see it linked.`;
  }

  return {
    noteKey,
    type,
    incidentType,
    when,
    where,
    what,
    done: extractDone(text, kind),
    harm,
    aiFields: ['type', 'patient', 'when', 'where', 'what', 'done', ...(llm.ok ? ['harm'] : [])],
    patternWarning,
    source: llm.ok ? 'llm' : 'rules',
    bed: p.bed ?? '',
    initials: p.initials ?? '',
    existingKey: flag?.incidentKey,
  };
}

function validKey(k: unknown): string {
  try {
    return assertKey(k);
  } catch {
    throw new AppError('BAD_INPUT', 'That note key is not valid (expected something like WARD-7).');
  }
}

export function describe(input: IncidentInput, extra: { harm: Harm; ward: string; bed: string }): string {
  const done = input.done.filter((d) => d.checked).map((d) => `- ${d.label}`);
  return [
    `What happened: ${input.what}`,
    `When: ${input.when}`,
    `Where: ${input.where}`,
    `Harm level: ${extra.harm}`,
    done.length ? `Already done:\n${done.join('\n')}` : 'Already done: nothing recorded',
    `Linked note: ${input.noteKey}`,
    'Reported via SafeShift · patients are identified by bed number and initials only.',
  ].join('\n\n');
}

async function checkJsmFields(config: AppConfig) {
  const jsm = config.jsm!;
  const cacheKey = keys.cache(`jsmtype:${jsm.serviceDeskId}:${jsm.requestTypeId}`);
  const cached = await store.get<{ ok: boolean; problem: string; at: number }>(cacheKey);
  if (cached && Date.now() - cached.at < 6 * 3600 * 1000) return cached;
  const fields = await requestTypeFields(jsm.serviceDeskId, jsm.requestTypeId, { asApp: true }).catch(() => null);
  // Can't read the fields: don't block, let JSM answer.
  if (!fields) return { ok: true, problem: '', at: Date.now() };
  const a = assessRequestType(fields);
  const res = { ok: a.usable, problem: a.usable ? '' : requestTypeProblem(a), at: Date.now() };
  await store.set(cacheKey, res);
  return res;
}

export interface CreateDeps {
  createRequest: typeof createRequest;
  createIssue: typeof createIssue;
}

const realDeps: CreateDeps = { createRequest, createIssue };

/** Creates the incident. Idempotent per note. Returns { key, url, mode }. */
export async function create(raw: Partial<IncidentInput>, deps: CreateDeps = realDeps): Promise<IncidentResult> {
  const noteKey = validKey(raw.noteKey);
  return withLock(`incident:${noteKey}`, 60_000, () => createLocked(noteKey, raw, deps), 'This incident is already being sent.');
}

async function createLocked(noteKey: string, raw: Partial<IncidentInput>, deps: CreateDeps): Promise<IncidentResult> {
  const anonymous = raw.anonymous === true;
  const who: Who = anonymous ? { asApp: true } : {};
  const config = await requireConfig();
  // Always read the note as the user first: anonymous reports run as the app, but only for notes the reporter can see.
  const { like } = await readNote(noteKey);
  const p = like.props;
  if (p.kind !== 'note') throw new AppError('BAD_INPUT', `${noteKey} is not a SafeShift shift note.`);

  if (p.flag?.incidentKey) {
    return { key: p.flag.incidentKey, url: issueUrl(config, p.flag.incidentKey), mode: config.incidentMode, duplicate: true };
  }

  const harm: Harm = HARMS.includes(raw.harm as Harm) ? (raw.harm as Harm) : 'low';
  const what = String(raw.what ?? '').trim().slice(0, 3000);
  if (what.length < 5) throw new AppError('BAD_INPUT', 'Describe what happened before sending.');
  if (looksLikeIdentifier(what)) {
    throw new AppError('IDENTIFIER', 'SafeShift uses bed + initials only.', 'Remove names, dates of birth and hospital numbers from "What happened", then send.');
  }
  const typeLabel = String(raw.type ?? p.flag?.type ?? 'Other').slice(0, 60);
  const incidentType = raw.incidentType ?? incidentTypeFromLabel(typeLabel);
  const input: IncidentInput = {
    noteKey,
    type: typeLabel,
    incidentType,
    harm,
    what,
    when: String(raw.when ?? '').slice(0, 60),
    where: String(raw.where ?? `${p.ward} · Bed ${p.bed}`).slice(0, 80),
    done: Array.isArray(raw.done) ? raw.done.slice(0, 8).map((d) => ({ label: String(d.label).slice(0, 80), checked: !!d.checked })) : [],
    anonymous,
  };
  const summary = `${TYPE_LABEL[incidentType]} · ${p.ward} · Bed ${p.bed} · ${p.shift}`;
  const description = describe(input, { harm, ward: p.ward, bed: p.bed ?? '' });
  const labels = ['safeshift', 'ss-incident', wardLabel(p.ward), `shift-${p.shift}`, ...(p.sample ? ['ss-sample'] : []), ...(anonymous ? ['ss-anonymous'] : [])];
  const matching = (await listPatterns().catch(() => [])).find(
    (x) => x.status === 'in-handovers' && x.type === incidentType && x.shift === p.shift && x.wards.includes(p.ward),
  );
  const occurredAt = shiftTimeToDate(p.shiftDate, p.shift, eventTime(like.description ?? '', p.time ?? '00:00', p.flag?.kind), config.timezone).toISOString();
  const incProps: SsProps = {
    v: 1,
    kind: 'incident',
    ward: p.ward,
    shift: p.shift,
    shiftDate: p.shiftDate,
    bed: p.bed,
    initials: p.initials,
    incident: { type: incidentType, harm, noteKey, occurredAt, anonymous, label: typeLabel, bed: p.bed, ...(matching ? { patternId: matching.id } : {}) },
    ...(p.sample ? { sample: true } : {}),
  };

  let key: string | undefined;
  let mode: 'jsm' | 'jira' = config.incidentMode;
  let note: string | undefined;

  if (config.incidentMode === 'jsm' && config.jsm) {
    const check = await checkJsmFields(config);
    if (!check.ok) {
      throw new AppError(
        'JSM_FIELDS',
        `SafeShift can't use the JSM request type set in setup: ${check.problem}.`,
        'Pick a simpler request type in SafeShift setup, or switch to "Log incidents as Jira issues".',
      );
    }
    try {
      const r = await deps.createRequest(
        { serviceDeskId: config.jsm.serviceDeskId, requestTypeId: config.jsm.requestTypeId, summary, description },
        who,
      );
      key = r.issueKey;
      mode = 'jsm';
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 0;
      if (anonymous && (status === 400 || status === 403 || status === 401)) {
        // Never fall back to asUser for anonymous reports: that would reveal the reporter.
        mode = 'jira';
        note = 'Sent anonymously as a Jira issue';
      } else {
        throw e;
      }
    }
  } else {
    mode = 'jira';
  }

  if (!key) {
    const created = await deps.createIssue(
      {
        projectId: config.projectId,
        issueTypeId: config.taskTypeId,
        summary,
        description: textToAdf(description),
        labels,
        props: incProps,
      },
      who,
    );
    key = created.key;
  } else {
    // JSM request: tag + property so trends and patterns see it (as app: the JSM project may not be writable by the nurse).
    await Promise.all([
      setProperty(key, incProps, { asApp: true }).catch((e) => console.warn('[safeshift] incident property failed', e instanceof HttpError ? e.status : '')),
      addLabels(key, labels, { asApp: true }).catch((e) => console.warn('[safeshift] incident labels failed', e instanceof HttpError ? e.status : '')),
    ]);
  }

  await linkIssues(noteKey, key, { asApp: true }).catch(() => undefined);
  const nextFlag: Flag = {
    ...(p.flag ?? { kind: incidentType === 'med' ? 'med' : incidentType === 'near' ? 'near' : 'fall', label: 'Reported', type: typeLabel, confidence: 100, phrase: '', source: 'rules' }),
    status: 'reported',
    incidentKey: key,
  } as Flag;
  await setProperty(noteKey, { ...p, flag: nextFlag }, anonymous ? { asApp: true } : {});
  console.log(`[safeshift] incident created ${key} mode=${mode} note=${noteKey}`);
  await afterIncident().catch(() => undefined);
  return { key, url: issueUrl(config, key), mode, duplicate: false, ...(note ? { note } : {}) };
}

export const issueUrl = (config: AppConfig, key: string) => `${config.siteUrl ?? ''}/browse/${key}`;

/** Re-scan patterns 10 s after an incident so the demo loop feels instant. */
const afterIncident = () => startJob('patternScan', ['Reading incidents', 'Looking for patterns'], {}, 10).then(() => undefined);

export async function dismiss(input: { noteKey?: unknown; reason?: unknown }): Promise<{ key: string }> {
  const noteKey = validKey(input.noteKey);
  const { like } = await readNote(noteKey);
  const p = like.props;
  if (!p.flag) throw new AppError('BAD_INPUT', 'That note has no flag.');
  if (p.flag.status === 'reported') throw new AppError('BAD_INPUT', 'That note was already reported.');
  await setProperty(noteKey, { ...p, flag: { ...p.flag, status: 'dismissed' } });
  await store.set(keys.feedback(noteKey), {
    noteKey,
    kind: p.flag.kind,
    source: p.flag.source,
    confidence: p.flag.confidence,
    ward: p.ward,
    reason: typeof input.reason === 'string' ? input.reason.slice(0, 200) : undefined,
    at: new Date().toISOString(),
  });
  return { key: noteKey };
}

export async function restore(input: { noteKey?: unknown }): Promise<{ key: string }> {
  const noteKey = validKey(input.noteKey);
  const { like } = await readNote(noteKey);
  const p = like.props;
  if (!p.flag || p.flag.status !== 'dismissed') return { key: noteKey };
  await setProperty(noteKey, { ...p, flag: { ...p.flag, status: 'open' } });
  await store.del(keys.feedback(noteKey)).catch(() => undefined);
  return { key: noteKey };
}
