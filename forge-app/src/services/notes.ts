/** Shift notes: add / update (asUser), with the beds-and-initials guard. */
import type { NoteDTO, SsProps } from '../shared/types';
import { textToAdf } from '../lib/adf';
import { currentShift } from '../lib/clock';
import { requireConfig, resolveWard } from '../lib/config';
import { AppError } from '../lib/errors';
import { createIssue, getIssue, getProperty, setProperty, updateIssueFields, type Who } from '../lib/jira';
import { assertKey, wardLabel } from '../lib/jql';
import { BED_RE, INITIALS_RE, looksLikeIdentifier, toNote } from './mapping';
import { getMe, toIssueLike } from './ward';
import { flagFromRules } from './detect';

const IDENTIFIER_MSG = 'SafeShift uses bed + initials only.';
const IDENTIFIER_HINT = 'Remove names, dates of birth and hospital numbers, then try again.';

export function validateNoteInput(input: { bed?: unknown; initials?: unknown; text?: unknown; time?: unknown }) {
  const bed = String(input.bed ?? '').trim().toUpperCase().replace(/^BED\s*/, '');
  const initials = String(input.initials ?? '').trim().toUpperCase();
  const text = String(input.text ?? '').trim();
  const time = input.time ? String(input.time).trim() : undefined;
  if (!BED_RE.test(bed)) throw new AppError('BAD_INPUT', 'Pick a bed (1–4 letters or numbers).');
  if (!INITIALS_RE.test(initials)) throw new AppError('BAD_INPUT', 'Initials look like "M.A." (letters with dots).');
  if (text.length < 3) throw new AppError('BAD_INPUT', 'Write a short note first.');
  if (text.length > 2000) throw new AppError('BAD_INPUT', 'Keep notes under 2,000 characters.');
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new AppError('BAD_INPUT', 'Time looks like 02:14.');
  if (looksLikeIdentifier(text)) throw new AppError('IDENTIFIER', IDENTIFIER_MSG, IDENTIFIER_HINT);
  return { bed, initials, text, time };
}

export async function addNote(input: { ward?: string; bed?: unknown; initials?: unknown; text?: unknown; time?: unknown }): Promise<NoteDTO> {
  const config = await requireConfig();
  const ward = resolveWard(config, input.ward);
  const v = validateNoteInput(input);
  const clock = currentShift(config);
  const me = await getMe(config);
  const time = v.time ?? clock.nowHHMM;
  const flag = flagFromRules(v.text);
  const props: SsProps = {
    v: 1,
    kind: 'note',
    ward: ward.name,
    shift: clock.shift,
    shiftDate: clock.shiftDate,
    bed: v.bed,
    initials: v.initials,
    time,
    by: me.initials,
    ...(flag ? { flag } : {}),
  };
  const created = await createIssue({
    projectId: config.projectId,
    issueTypeId: config.taskTypeId,
    summary: `${time} · Bed ${v.bed} · ${me.initials}`,
    description: textToAdf(v.text),
    labels: ['safeshift', 'ss-note', wardLabel(ward.name), `shift-${clock.shift}`],
    props,
  });
  console.log(`[safeshift] note created ${created.key}`);
  return toNote({ key: created.key, description: v.text, props });
}

export async function updateNote(input: { key?: unknown; text?: unknown }): Promise<NoteDTO> {
  const key = (() => {
    try {
      return assertKey(input.key);
    } catch {
      throw new AppError('BAD_INPUT', 'That note key is not valid.');
    }
  })();
  const text = String(input.text ?? '').trim();
  if (text.length < 3) throw new AppError('BAD_INPUT', 'Write a short note first.');
  if (looksLikeIdentifier(text)) throw new AppError('IDENTIFIER', IDENTIFIER_MSG, IDENTIFIER_HINT);
  const props = await getProperty(key);
  if (!props || props.kind !== 'note') throw new AppError('NOT_FOUND', 'That is not a SafeShift note.');
  await updateIssueFields(key, { description: textToAdf(text) });
  if (!props.flag || props.flag.status === 'open') {
    const flag = flagFromRules(text);
    const next: SsProps = { ...props };
    if (flag) next.flag = flag;
    else delete next.flag;
    await setProperty(key, next);
    return toNote({ key, description: text, props: next });
  }
  return toNote({ key, description: text, props });
}

/** Reads one note as the given principal. */
export async function readNote(key: string, who: Who = {}) {
  const issue = await getIssue(key, ['summary', 'description', 'labels', 'status'], who);
  const like = toIssueLike(issue);
  if (!like || like.props.kind !== 'note') throw new AppError('NOT_FOUND', `${key} is not a SafeShift note.`);
  return { issue, like };
}
