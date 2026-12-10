/** In-app "Ask SafeShift": grounded answer from the shift bundle + trends. LLM first, rules fallback. */
import type { AskAnswer, ShiftBundle } from '../shared/types';
import { AppError } from '../lib/errors';
import { chatJson, isObj, str } from '../lib/llm';
import { listPatterns } from './alerts';
import { looksLikeIdentifier } from './mapping';
import { getWardSafetyTrends } from './trends';
import { getShiftBundle } from './ward';

const SYSTEM = `You are SafeShift, a calm, precise patient-safety assistant for ward nurses. Answer ONLY from the shift data given. Beds and initials only; never names. No diagnoses or medication advice: refer to the doctor or local policy. Two to four short sentences. Bold the most important bed with **double asterisks**. If the data doesn't answer the question, say so.
Reply with JSON only: {"answer":"…","sources":["WARD-12", "…"]} where sources are issue keys from the data that support the answer (max 4).`;

function context(b: ShiftBundle, trends: Awaited<ReturnType<typeof getWardSafetyTrends>> | null, patterns: string[]) {
  const lines = [
    `Ward ${b.header.ward}, ${b.header.shift}, now ${b.header.now}, handover ${b.header.handoverAt}.${b.sample ? ' (sample data)' : ''}`,
    'PATIENTS:',
    ...b.patients.map((p) => `${p.key} Bed ${p.bed} ${p.initials} risk=${p.risk} NEWS2=${p.news2} why: ${p.why} next: ${p.next} ${p.due}`),
    'NOTES:',
    ...b.notes.map((n) => `${n.key} ${n.time} Bed ${n.bed} ${n.initials}: ${n.text.replace(/[{}]/g, '')}${n.flag ? ` [${n.flag.label}, ${n.flag.status}${n.flag.incidentKey ? ` → ${n.flag.incidentKey}` : ''}]` : ''}`),
    'TASKS:',
    ...b.tasks.map((t) => `${t.key} ${t.time} ${t.what} Bed ${t.bed} ${t.done ? 'done' : t.state}`),
  ];
  if (trends) lines.push(`TRENDS (${trends.days} days): ${trends.total} incidents; hotspots: ${trends.hotspots.map((h) => `${h.label} ${h.count}`).join('; ')}`);
  if (patterns.length) lines.push(`PATTERNS: ${patterns.join('; ')}`);
  return lines.join('\n').slice(0, 12000);
}

export function rulesAnswer(question: string, b: ShiftBundle): Omit<AskAnswer, 'question'> {
  const qq = question.toLowerCase();
  const bedM = /\bbed\s*(\w{1,4})\b/i.exec(question);
  if (bedM) {
    const bed = bedM[1].padStart(2, '0');
    const p = b.patients.find((x) => x.bed === bed);
    if (p) {
      const notes = b.notes.filter((n) => n.bed === bed);
      return {
        answer: `**Bed ${p.bed} (${p.initials})** is ${p.risk} risk, NEWS2 ${p.news2}. ${p.why} Next: ${p.next}${p.due ? ` at ${p.due}` : ''}.`,
        sources: [{ key: p.key, title: `Patient · Bed ${p.bed}` }, ...notes.slice(0, 2).map((n) => ({ key: n.key, title: `Note · ${n.time}` }))],
        source: 'rules',
      };
    }
  }
  if (/overdue|late|due|task/.test(qq)) {
    const open = b.tasks.filter((t) => !t.done && (t.state === 'overdue' || t.state === 'due'));
    return {
      answer: open.length
        ? `Here's what I found: ${open.map((t) => `**${t.what}** (Bed ${t.bed}, ${t.state === 'overdue' ? `overdue since ${t.time}` : `due ${t.time}`})`).join(', ')}.`
        : 'Nothing is overdue or due soon.',
      sources: open.slice(0, 4).map((t) => ({ key: t.key, title: `Task · ${t.time}` })),
      source: 'rules',
    };
  }
  if (/incident|flag|fall|insulin|near miss|missed/.test(qq)) {
    const flagged = b.notes.filter((n) => n.flag && n.flag.status !== 'dismissed');
    return {
      answer: flagged.length
        ? `Here's what I found: ${flagged.map((n) => `**${n.flag!.label}** in Bed ${n.bed} at ${n.time} (${n.flag!.status === 'reported' ? `reported as ${n.flag!.incidentKey}` : 'not reported yet'})`).join('; ')}.` +
          (b.alerts[0] ? ` Safety alert: ${b.alerts[0].headline} ${b.alerts[0].rest}.` : '')
        : 'No possible incidents in this shift’s notes.',
      sources: flagged.slice(0, 4).map((n) => ({ key: n.key, title: `Note · ${n.time}` })),
      source: 'rules',
    };
  }
  const watch = b.patients.filter((p) => p.risk === 'critical' || p.risk === 'high');
  return {
    answer: watch.length
      ? `Here's what I found: start with **Bed ${watch[0].bed} (${watch[0].initials})**: ${watch[0].why}${watch[1] ? ` Then Bed ${watch[1].bed} (${watch[1].initials}): ${watch[1].why}` : ''}`
      : b.summary.text,
    sources: watch.slice(0, 3).map((p) => ({ key: p.key, title: `Patient · Bed ${p.bed}` })),
    source: 'rules',
  };
}

export async function ask(input: { question?: unknown; ward?: unknown }): Promise<AskAnswer> {
  const question = typeof input.question === 'string' ? input.question.trim().slice(0, 300) : '';
  if (question.length < 3) throw new AppError('BAD_INPUT', 'Ask a question about the ward.');
  if (looksLikeIdentifier(question)) {
    return {
      question,
      answer: 'SafeShift uses **bed numbers and initials only**. Please ask again without names, dates of birth or hospital numbers.',
      sources: [],
      source: 'rules',
    };
  }
  const b = await getShiftBundle({ ward: typeof input.ward === 'string' ? input.ward : undefined });
  const [trends, patterns] = await Promise.all([
    /trend|pattern|week|month|alert|why/i.test(question) ? getWardSafetyTrends({ ward: b.header.ward, days: 30 }).catch(() => null) : Promise.resolve(null),
    listPatterns().then((ps) => ps.filter((p) => p.status !== 'dismissed').map((p) => `${p.title} (${p.count} in 14d, ${p.status})`)).catch(() => []),
  ]);
  const keys = new Map<string, string>([
    ...b.patients.map((p) => [p.key, `Patient · Bed ${p.bed}`] as [string, string]),
    ...b.notes.map((n) => [n.key, `Note · ${n.time}`] as [string, string]),
    ...b.tasks.map((t) => [t.key, `Task · ${t.time}`] as [string, string]),
  ]);
  for (const n of b.notes) if (n.flag?.incidentKey) keys.set(n.flag.incidentKey, 'Incident');
  const r = await chatJson({
    system: SYSTEM,
    user: `${context(b, trends, patterns)}\n\nQUESTION: ${question}`,
    validate: (x) => {
      if (!isObj(x)) return null;
      const answer = str(x.answer, 900);
      if (!answer) return null;
      const sources = Array.isArray(x.sources) ? x.sources.map(String).filter((k) => keys.has(k)).slice(0, 4) : [];
      return { answer, sources };
    },
    maxTokens: 500,
    timeoutMs: 20000,
    prefer: 'haiku',
    tag: 'ask',
  });
  if (r.ok) return { question, answer: r.data.answer, sources: r.data.sources.map((k) => ({ key: k, title: keys.get(k)! })), source: 'llm' };
  return { question, ...rulesAnswer(question, b) };
}
