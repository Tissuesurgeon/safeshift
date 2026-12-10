/** Incident detection over notes: rules always, the Forge LLM when available. LLM phrases must be exact substrings. */
import type { Flag, FlagKind, SsProps } from '../shared/types';
import { currentShift } from '../lib/clock';
import { requireConfig, resolveWard } from '../lib/config';
import { setProperty, type Who } from '../lib/jira';
import { chatJson, isObj, num, str } from '../lib/llm';
import { detectRules, FLAG_LABEL } from './detectRules';
import { loadWardItems } from './ward';
import type { IssueLike } from './mapping';

export function flagFromRules(text: string): Flag | undefined {
  const hit = detectRules(text);
  if (!hit) return undefined;
  return { ...hit, status: 'open', source: 'rules' };
}

export interface LlmVerdict {
  i: number;
  kind: FlagKind | 'none';
  type?: string;
  phrase?: string;
  confidence?: number;
}

const SYSTEM = `You are a patient-safety reviewer on a hospital ward. For each numbered shift note decide if it describes a fall, a medication error (late, missed, wrong or double dose), a near miss, or none.
Quote the exact phrase from the note that shows it (copy it character for character, max 120 characters).
Be conservative: ordinary care, plans and observations are "none". A near miss is harm that was caught in time.
Reply with JSON only: {"results":[{"i":1,"kind":"fall|med|near|none","type":"short label e.g. Fall · unwitnessed","phrase":"exact quote","confidence":0-100}]}`;

const TYPE_DEFAULT: Record<FlagKind, string> = {
  fall: 'Fall · unwitnessed',
  med: 'Medication · late dose',
  near: 'Near miss',
};

export function validateVerdicts(x: unknown): LlmVerdict[] | null {
  if (!isObj(x) || !Array.isArray(x.results)) return null;
  const out: LlmVerdict[] = [];
  for (const r of x.results) {
    if (!isObj(r)) continue;
    const i = num(r.i);
    const kind = r.kind;
    if (i === null || !['fall', 'med', 'near', 'none'].includes(String(kind))) continue;
    out.push({
      i,
      kind: kind as LlmVerdict['kind'],
      type: str(r.type, 60) ?? undefined,
      phrase: str(r.phrase, 160) ?? undefined,
      confidence: num(r.confidence) ?? undefined,
    });
  }
  return out;
}

/** One batched LLM call for up to 20 notes. Returns null when the LLM is unavailable/invalid. */
/** Per note: Flag, null (LLM says none) or undefined (invalid quote → use rules). */
export async function detectLlm(texts: string[]): Promise<(Flag | null | undefined)[] | null> {
  if (!texts.length) return [];
  const batch = texts.slice(0, 20);
  const user = batch.map((t, i) => `${i + 1}. ${t.replace(/\s+/g, ' ').slice(0, 800)}`).join('\n');
  const r = await chatJson({ system: SYSTEM, user, validate: validateVerdicts, maxTokens: 1500, tag: 'detect', timeoutMs: 18000 });
  if (!r.ok) return null;
  return batch.map((text, idx) => {
    const v = r.data.find((x) => x.i === idx + 1);
    if (!v || v.kind === 'none') return null;
    const phrase = v.phrase?.trim();
    // Guard: the highlight must be an exact substring of the note. Otherwise discard this verdict.
    if (!phrase || !text.includes(phrase)) return undefined;
    return {
      kind: v.kind,
      label: FLAG_LABEL[v.kind],
      type: v.type || TYPE_DEFAULT[v.kind],
      confidence: Math.max(50, Math.min(99, Math.round(v.confidence ?? 85))),
      phrase,
      status: 'open',
      source: 'llm',
    } as Flag;
  });
}

/**
 * Merge rules + LLM. `undefined` from the LLM = invalid quote → fall back to rules.
 * `null` = LLM says none → trust it only if rules agree or rules confidence is weak.
 */
export function mergeFlag(rules: Flag | undefined, llm: Flag | null | undefined, llmRan: boolean): Flag | undefined {
  if (!llmRan) return rules;
  if (llm === undefined) return rules;
  if (llm) return llm;
  if (rules && rules.confidence >= 80) return rules;
  return undefined;
}

export interface ScanResult {
  scanned: number;
  flagged: number;
  changed: number;
  source: 'llm' | 'rules';
}

/** Scans notes that don't have a final status yet and writes their flag property. Never touches reported/dismissed. */
export async function scanItems(notes: IssueLike[], who: Who): Promise<ScanResult> {
  const candidates = notes.filter((n) => !n.props.flag || n.props.flag.status === 'open');
  const texts = candidates.map((n) => n.description ?? '');
  const llm = await detectLlm(texts);
  let changed = 0;
  let flagged = 0;
  await Promise.all(
    candidates.map(async (n, idx) => {
      const rules = flagFromRules(texts[idx]);
      const next = mergeFlag(rules, llm ? llm[idx] : null, !!llm && idx < 20);
      const prev = n.props.flag;
      if (next) flagged++;
      const same =
        (!prev && !next) ||
        (prev && next && prev.kind === next.kind && prev.phrase === next.phrase && prev.source === next.source && prev.confidence === next.confidence);
      if (same) return;
      const props: SsProps = { ...n.props };
      if (next) props.flag = next;
      else delete props.flag;
      await setProperty(n.key, props, who);
      n.props = props;
      changed++;
    }),
  );
  const final = notes.filter((n) => n.props.flag && n.props.flag.status !== 'dismissed').length;
  console.log(`[safeshift] scan notes=${notes.length} candidates=${candidates.length} changed=${changed} source=${llm ? 'llm' : 'rules'}`);
  return { scanned: notes.length, flagged: Math.max(flagged, final), changed, source: llm ? 'llm' : 'rules' };
}

export async function scanNotes(input: { ward?: string; shiftDate?: string }, who: Who = {}): Promise<ScanResult> {
  const config = await requireConfig();
  const ward = resolveWard(config, input.ward);
  const clock = currentShift(config);
  const items = await loadWardItems(config, ward, { shift: clock.shift, shiftDate: input.shiftDate ?? clock.shiftDate }, who);
  return scanItems(items.notes, who);
}
