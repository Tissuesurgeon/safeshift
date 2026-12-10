/**
 * Deterministic incident detection: dictionaries + regexes. Always available (the LLM is an upgrade, not a dependency).
 * The returned `phrase` is always an exact substring of the input text.
 */
import type { FlagKind } from '../shared/types';

export interface RuleHit {
  kind: FlagKind;
  label: string;
  type: string;
  confidence: number;
  phrase: string;
}

interface Rule {
  kind: FlagKind;
  re: RegExp;
  type: string;
  confidence: number;
}

// Order matters: near-miss phrases ("nearly fell") must win over plain fall words.
const RULES: Rule[] = [
  { kind: 'near', re: /\b(nearly|almost) (climbed|fell|fallen|slipped|given|gave|administered)\b/i, type: 'Near miss · fall', confidence: 82 },
  { kind: 'near', re: /\bnear[- ]miss\b/i, type: 'Near miss', confidence: 80 },
  { kind: 'near', re: /\bcaught (before|in time|just in time)\b/i, type: 'Near miss · fall', confidence: 74 },
  { kind: 'near', re: /\bwrong (wristband|name band|id band)\b/i, type: 'Near miss · identification', confidence: 78 },
  { kind: 'near', re: /\b(stopped|spotted) before (it was )?(given|administered)\b/i, type: 'Near miss · medication', confidence: 78 },
  { kind: 'fall', re: /\bunwitnessed fall\b/i, type: 'Fall · unwitnessed', confidence: 85 },
  { kind: 'fall', re: /\bfound (him|her|them|the patient|patient|pt|[A-Z]\.[A-Z]\.(?:[A-Z]\.)?)? ?(lying )?on the floor\b/i, type: 'Fall · unwitnessed', confidence: 84 },
  { kind: 'fall', re: /\bon the floor\b/i, type: 'Fall · unwitnessed', confidence: 72 },
  { kind: 'fall', re: /\bslid (off|out of|down)\b/i, type: 'Fall · witnessed', confidence: 76 },
  { kind: 'fall', re: /\b(fell|has fallen|had a fall|a fall)\b/i, type: 'Fall · witnessed', confidence: 78 },
  { kind: 'fall', re: /\bclimb(ing|ed)? (over )?(the )?bed ?rails?\b/i, type: 'Fall · risk', confidence: 66 },
  { kind: 'med', re: /\bgiven (at \d{1,2}[:.]?\d{2}|late|\d+ ?(h|hr|hrs|hours?|mins?|minutes?) late)\b/i, type: 'Medication · late dose', confidence: 80 },
  { kind: 'med', re: /\bmissed (dose|insulin|medication|medicine|antibiotic)s?\b/i, type: 'Medication · missed dose', confidence: 82 },
  { kind: 'med', re: /\bwrong (dose|patient|drug|medicine|medication)\b/i, type: 'Medication · wrong dose', confidence: 85 },
  { kind: 'med', re: /\bdouble dose\b/i, type: 'Medication · wrong dose', confidence: 84 },
  { kind: 'med', re: /\bpump alarm (was )?missed\b/i, type: 'Medication · late dose', confidence: 70 },
  { kind: 'med', re: /\b(dose|insulin|medication|medicine) (was )?omitted\b/i, type: 'Medication · missed dose', confidence: 80 },
];

const LABEL: Record<FlagKind, string> = {
  fall: 'Possible fall',
  med: 'Possible medication error',
  near: 'Possible near miss',
};

/** Expands a match to its clause (bounded by . ; — , or line end), max 120 chars, and keeps it a substring. */
export function expandToClause(text: string, start: number, end: number): string {
  const stops = /[.;!?\n—]/;
  let s = start;
  while (s > 0 && !stops.test(text[s - 1]) && start - s < 80) s--;
  let e = end;
  while (e < text.length && !stops.test(text[e]) && e - end < 80) e++;
  let phrase = text.slice(s, e).trim();
  if (phrase.length > 120) {
    phrase = text.slice(start, end);
  }
  // strip a leading conjunction/comma
  phrase = phrase.replace(/^(and|but|then|,)\s+/i, '');
  return phrase;
}

export function detectRules(text: string): RuleHit | undefined {
  if (!text) return undefined;
  for (const r of RULES) {
    const m = r.re.exec(text);
    if (!m) continue;
    const phrase = expandToClause(text, m.index, m.index + m[0].length);
    return { kind: r.kind, label: LABEL[r.kind], type: r.type, confidence: r.confidence, phrase };
  }
  return undefined;
}

export { LABEL as FLAG_LABEL };
