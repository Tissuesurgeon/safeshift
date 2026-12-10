/** Monthly learning summary: LLM over aggregated numbers + pattern copy only (never raw notes). Template fallback. */
import type { LearningSummaryDTO } from '../shared/types';
import { nowFor } from '../lib/clock';
import { requireConfig } from '../lib/config';
import { createPage, findPage, pageUrl, updatePage, getPage } from '../lib/confluence';
import { AppError } from '../lib/errors';
import { keys, store } from '../lib/kvs';
import { chatJson, isObj, str } from '../lib/llm';
import { monthName, localParts } from '../lib/time';
import { listPatterns } from './alerts';
import { esc } from './publish';
import { getMe } from './ward';
import { getLeadDashboard } from './trends';

const CACHE_MS = 6 * 3600 * 1000;

const SYSTEM = `You draft a monthly patient-safety learning summary for ward nurses, from aggregated incident numbers and approved safety patterns (no patient details).
Return JSON: {"title":"≤ 10 words","body":"≤ 60 words, plain English, factual, no blame","actions":["3 concrete practice changes, each ≤ 16 words"]}`;

export async function getLearning(input: { regenerate?: unknown }): Promise<LearningSummaryDTO> {
  const config = await requireConfig();
  const cacheKey = keys.cache('learning');
  if (input.regenerate === true) {
    const me = await getMe(config);
    if (!me.isSafetyLead) throw new AppError('NOT_SAFETY_LEAD', 'Only safety leads can regenerate the summary.');
  } else {
    const hit = await store.get<LearningSummaryDTO>(cacheKey);
    if (hit && Date.now() - new Date(hit.generatedAt).getTime() < CACHE_MS) return hit;
  }
  const [dash, patterns, handovers] = await Promise.all([
    getLeadDashboard({ range: '30d' }),
    listPatterns(),
    store.list<unknown>('handover:', 500).then((r) => r.filter((x) => !x.key.endsWith(':draft')).length),
  ]);
  const live = patterns.filter((p) => p.status === 'in-handovers' || p.status === 'needs-review');
  const month = monthName(localParts(nowFor(config), config.timezone).date);
  const totals = dash.weekly.reduce(
    (a, w) => ({ falls: a.falls + w.falls, medication: a.medication + w.medication, nearMiss: a.nearMiss + w.nearMiss, pressure: a.pressure + w.pressure }),
    { falls: 0, medication: 0, nearMiss: 0, pressure: 0 },
  );
  const hot = dash.heat.rows
    .flatMap((w, i) => dash.heat.cols.map((c, j) => ({ w, c, v: dash.heat.values[i][j] })))
    .sort((a, b) => b.v - a.v)
    .slice(0, 3);
  const r = await chatJson({
    system: SYSTEM,
    user: JSON.stringify({
      month, incidentsLast30Days: dash.total, byType: totals, hotspots: hot.map((h) => `${h.w} ${h.c}: ${h.v}`),
      patterns: live.map((p) => ({ title: p.title, detail: p.detail, status: p.status, alert: p.alertText })),
    }),
    validate: (x) => {
      if (!isObj(x) || !Array.isArray(x.actions)) return null;
      const title = str(x.title, 90);
      const body = str(x.body, 500);
      const actions = x.actions.map((a) => str(a, 140)).filter((a): a is string => !!a).slice(0, 3);
      return title && body && actions.length === 3 ? { title, body, actions } : null;
    },
    maxTokens: 600,
    timeoutMs: 25000,
    prefer: 'sonnet',
    tag: 'learning',
  });
  const top = live[0];
  const tpl = {
    title: top ? `${top.title}: what we're changing` : `${month}: a steady month on the wards`,
    body: top
      ? `${dash.total} incidents were reported in the last 30 days. ${top.detail} Most were low or no harm, and reporting stayed high, which is how we spotted it early.`
      : `${dash.total} incidents were reported in the last 30 days with no clear pattern. Keep reporting near misses: they help us see problems before harm happens.`,
    actions: top
      ? [top.alertText.split(/[;.]/)[0].trim(), 'Discuss the pattern at every safety huddle this month', 'Review progress at the next ward meeting']
      : ['Keep reporting near misses', 'Share one safety learning at each huddle', 'Check time-critical doses on the evening round'],
  };
  const copy = r.ok ? r.data : tpl;
  const out: LearningSummaryDTO = {
    label: r.ok ? `Draft by SafeShift agent · ${month} learning summary` : `Built from your data · ${month} learning summary`,
    ...copy,
    basedOn: `${dash.total} incident reports · ${handovers} handovers`,
    shareWith: config.staff.slice(0, 4).map((s) => s.id),
    source: r.ok ? 'llm' : 'template',
    generatedAt: new Date().toISOString(),
  };
  await store.set(cacheKey, out);
  return out;
}

export function toMarkdown(l: LearningSummaryDTO): string {
  return [`# ${l.title}`, '', `_${l.label}_`, '', l.body, '', ...l.actions.map((a, i) => `${i + 1}. ${a}`), '', `Based on ${l.basedOn}.`].join('\n');
}

export async function shareLearning(): Promise<{ markdown: string; url: string | null }> {
  const config = await requireConfig();
  const me = await getMe(config);
  if (!me.isSafetyLead) throw new AppError('NOT_SAFETY_LEAD', 'Only safety leads can publish the learning summary.');
  const l = await getLearning({});
  const markdown = toMarkdown(l);
  if (!config.confluence?.spaceId) return { markdown, url: null };
  const month = monthName(localParts(nowFor(config), config.timezone).date);
  const title = `Learning summary · ${month} ${localParts(nowFor(config), config.timezone).date.slice(0, 4)}`;
  const storage =
    `<ac:structured-macro ac:name="info"><ac:rich-text-body><p>${esc(l.label)} · reviewed by ${esc(me.name)}</p></ac:rich-text-body></ac:structured-macro>` +
    `<h2>${esc(l.title)}</h2><p>${esc(l.body)}</p><ol>${l.actions.map((a) => `<li>${esc(a)}</li>`).join('')}</ol><p><em>Based on ${esc(l.basedOn)}.</em></p>`;
  const existing = await findPage(config.confluence.spaceId, title);
  const page = existing
    ? await updatePage({ id: existing.id, title, version: (existing.version?.number ?? (await getPage(existing.id)).version?.number ?? 1) + 1, storage })
    : await createPage({ spaceId: config.confluence.spaceId, title, parentId: config.confluence.parentPageId, storage });
  return { markdown, url: pageUrl(config.siteUrl ?? '', page) };
}
