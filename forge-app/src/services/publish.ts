/**
 * Publish a reviewed handover draft to Confluence (asUser — the nurse's explicit action), plus read receipts.
 * Without Confluence the handover is kept in SafeShift (in-app page + copy as text).
 */
import type { AppConfig, HandoverDraft, HandoverSection, PublishedHandover, ReadReceipt, Severity } from '../shared/types';
import { currentShift, nowFor } from '../lib/clock';
import { patchConfig, requireConfig, resolveWard } from '../lib/config';
import { addFooterComment, createPage, findPage, getPage, pageUrl, updatePage } from '../lib/confluence';
import { AppError, HttpError } from '../lib/errors';
import { keys, store } from '../lib/kvs';
import { withLock } from '../lib/lock';
import { getJob } from '../lib/queue';
import { localParts } from '../lib/time';
import { handoverTitle } from './handover';
import { getMe } from './ward';

export const PARENT_TITLE = 'SafeShift handovers';

export function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SEV: Record<Severity, { colour: string; word: string }> = {
  critical: { colour: 'Red', word: 'CRITICAL' },
  high: { colour: 'Yellow', word: 'HIGH' },
  medium: { colour: 'Blue', word: 'MEDIUM' },
  low: { colour: 'Green', word: 'LOW' },
};

const status = (colour: string, title: string) =>
  `<ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">${colour}</ac:parameter><ac:parameter ac:name="title">${esc(title)}</ac:parameter></ac:structured-macro>`;

const macro = (name: string, inner: string, title?: string) =>
  `<ac:structured-macro ac:name="${name}">${title ? `<ac:parameter ac:name="title">${esc(title)}</ac:parameter>` : ''}<ac:rich-text-body>${inner}</ac:rich-text-body></ac:structured-macro>`;

const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-\d+$/;

function issueLink(siteUrl: string | undefined, key: string) {
  if (!siteUrl || !ISSUE_KEY.test(key)) return esc(key);
  return `<a href="${esc(`${siteUrl}/browse/${key}`)}">${esc(key)}</a>`;
}

function rowStatus(s: string) {
  if (s === 'Overdue') return status('Red', 'Overdue');
  if (s === 'Sent') return status('Green', 'Sent');
  return status('Grey', s);
}

function sectionToStorage(s: HandoverSection, siteUrl?: string): string {
  if (s.kind === 'alert') {
    return `<h2>${esc(s.title)}</h2>${macro('warning', `<p><strong>${esc(s.lead)}</strong> ${esc(s.body)}</p>`, 'Approved by the safety lead')}`;
  }
  if (s.kind === 'cards') {
    const rows = s.cards
      .map(
        (c) =>
          `<tr><td><strong>Bed ${esc(c.bed)}</strong> · ${esc(c.initials)}</td><td>${status(SEV[c.risk].colour, SEV[c.risk].word)}</td><td>${esc(c.summary)}</td><td>${esc(c.action)}</td></tr>`,
      )
      .join('');
    return `<h2>${esc(s.title)}</h2><table><tbody><tr><th>Patient</th><th>Risk</th><th>Summary</th><th>Next action</th></tr>${rows}</tbody></table>`;
  }
  if (s.kind === 'rows') {
    const rows = s.rows.map((r) => `<tr><td>${issueLink(siteUrl, r.key)}</td><td>${esc(r.what)}</td><td>${rowStatus(r.status)}</td></tr>`).join('');
    return `<h2>${esc(s.title)}</h2><table><tbody><tr><th>Item</th><th>What</th><th>Status</th></tr>${rows}</tbody></table>`;
  }
  return `<h2>${esc(s.title)}</h2><p>${esc(s.body)}</p>`;
}

export function toStorage(draft: HandoverDraft, reviewer: string, siteUrl?: string): string {
  const by = draft.source === 'llm' ? 'Written by SafeShift agent' : 'Built by SafeShift from the shift notes';
  return [
    macro('info', `<p>${esc(by)} · reviewed by ${esc(reviewer)} · ${esc(draft.meta)}</p><p>Patients are identified by bed number and initials only.</p>`),
    ...draft.sections.map((s) => sectionToStorage(s, siteUrl)),
  ].join('');
}

export function toPlainText(draft: HandoverDraft): string {
  const out = [`${draft.title} · ${draft.subtitle}`, draft.meta, ''];
  for (const s of draft.sections) {
    out.push(s.title.toUpperCase());
    if (s.kind === 'alert') out.push(`${s.lead} ${s.body}`);
    else if (s.kind === 'cards') s.cards.forEach((c) => out.push(`- Bed ${c.bed} ${c.initials} (${c.risk}): ${c.summary} → ${c.action}`));
    else if (s.kind === 'rows') s.rows.forEach((r) => out.push(`- ${r.key} ${r.what} [${r.status}]`));
    else out.push(s.body);
    out.push('');
  }
  return out.join('\n').trim();
}

async function ensureParent(config: AppConfig): Promise<string | undefined> {
  const conf = config.confluence!;
  if (conf.parentPageId) {
    const ok = await getPage(conf.parentPageId).then(() => true).catch(() => false);
    if (ok) return conf.parentPageId;
  }
  const found = await findPage(conf.spaceId, PARENT_TITLE);
  const id =
    found?.id ??
    (await createPage({
      spaceId: conf.spaceId,
      title: PARENT_TITLE,
      storage: macro('info', '<p>Shift handovers published by SafeShift. Beds and initials only.</p>'),
    })).id;
  await patchConfig({ confluence: { ...conf, parentPageId: id } });
  return id;
}

async function loadDraft(input: { jobId?: unknown; ward?: unknown; shiftDate?: unknown }, config: AppConfig): Promise<HandoverDraft> {
  if (typeof input.jobId === 'string' && /^handover-[a-z0-9]+-[a-z0-9]+$/.test(input.jobId)) {
    const job = await getJob<{ draft?: HandoverDraft }>(input.jobId);
    if (job?.status === 'done' && job.result?.draft?.id) return job.result.draft;
  }
  const ward = resolveWard(config, typeof input.ward === 'string' ? input.ward : undefined);
  const date = typeof input.shiftDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.shiftDate) ? input.shiftDate : currentShift(config).shiftDate;
  const d = await store.get<HandoverDraft>(keys.handoverDraft(ward.name, date));
  if (!d) throw new AppError('NOT_FOUND', 'No handover draft yet.', 'Press "Write handover" first.');
  return d;
}

export async function publish(input: { jobId?: unknown; ward?: unknown; shiftDate?: unknown }): Promise<PublishedHandover & { text: string }> {
  const config = await requireConfig();
  const draft = await loadDraft(input, config);
  return withLock(`publish:${draft.ward}:${draft.shiftDate}`, 60_000, () => publishLocked(config, draft), 'This handover is already being published.');
}

async function publishLocked(config: AppConfig, draft: HandoverDraft): Promise<PublishedHandover & { text: string }> {
  const me = await getMe(config);
  const title = handoverTitle(draft.ward, draft.shift, draft.shiftDate);
  const prev = await store.get<PublishedHandover>(keys.handover(draft.ward, draft.shiftDate));
  let url: string | null = null;
  let pageId: string | undefined;
  let version: number | undefined;
  let inApp = true;

  if (config.confluence?.spaceId) {
    try {
      const storage = toStorage(draft, me.name, config.siteUrl);
      const parentId = await ensureParent(config);
      const existing = await findPage(config.confluence.spaceId, title);
      const page = existing
        ? await updatePage({ id: existing.id, title, version: (existing.version?.number ?? (await getPage(existing.id)).version?.number ?? 1) + 1, storage })
        : await createPage({ spaceId: config.confluence.spaceId, title, parentId, storage });
      pageId = page.id;
      version = page.version?.number ?? (existing ? (existing.version?.number ?? 1) + 1 : 1);
      url = pageUrl(config.siteUrl ?? '', page);
      inApp = false;
    } catch (e) {
      console.warn('[safeshift] confluence publish failed, keeping in-app', e instanceof HttpError ? e.status : 'error');
    }
  }

  const rec: PublishedHandover = {
    ward: draft.ward,
    shiftDate: draft.shiftDate,
    pageId,
    url,
    inApp,
    title,
    // Demo clock: stamp on the demo timeline (06:18) so times match the story; live: real time.
    publishedAt: nowFor(config).toISOString(),
    publishedAtLabel: localParts(nowFor(config), config.timezone).time,
    publishedBy: me.accountId,
    publishedByName: me.name,
    draft,
    version: version ?? (prev?.version ?? 0) + 1,
  };
  await store.set(keys.handover(draft.ward, draft.shiftDate), rec);
  console.log(`[safeshift] handover published ${draft.ward} ${draft.shiftDate} inApp=${inApp} v=${rec.version}`);
  return { ...rec, text: toPlainText(draft) };
}

function where(config: AppConfig, input: { ward?: unknown; shiftDate?: unknown }) {
  const ward = resolveWard(config, typeof input.ward === 'string' ? input.ward : undefined);
  const date = typeof input.shiftDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.shiftDate) ? input.shiftDate : currentShift(config).shiftDate;
  return { ward: ward.name, date };
}

export async function getHandover(input: { ward?: unknown; shiftDate?: unknown }) {
  const config = await requireConfig();
  const w = where(config, input);
  const [published, draft] = await Promise.all([
    store.get<PublishedHandover>(keys.handover(w.ward, w.date)),
    store.get<HandoverDraft>(keys.handoverDraft(w.ward, w.date)),
  ]);
  return { published: published ? { ...published, text: toPlainText(published.draft) } : null, draft: draft ?? null };
}

export async function ack(input: { ward?: unknown; shiftDate?: unknown }) {
  const config = await requireConfig();
  const w = where(config, input);
  const pub = await store.get<PublishedHandover>(keys.handover(w.ward, w.date));
  if (!pub) throw new AppError('NOT_FOUND', 'This handover has not been published yet.');
  const me = await getMe(config);
  const k = keys.read(w.ward, w.date, me.accountId);
  const existing = await store.get<{ at: string; name: string }>(k);
  if (existing) return existing;
  const at = nowFor(config).toISOString();
  const rec = { at, name: me.name, initials: me.initials };
  await store.set(k, rec);
  if (pub.pageId) {
    const hhmm = localParts(new Date(at), config.timezone).time;
    await addFooterComment(pub.pageId, `<p>Read by ${esc(me.name)} at ${esc(hhmm)} via SafeShift</p>`).catch((e) =>
      console.warn('[safeshift] footer comment failed', e instanceof HttpError ? e.status : 'error'),
    );
  }
  return rec;
}

export async function reads(input: { ward?: unknown; shiftDate?: unknown }): Promise<{ receipts: ReadReceipt[]; read: number; total: number; mine: boolean }> {
  const config = await requireConfig();
  const w = where(config, input);
  const [rows, me] = await Promise.all([store.list<{ at: string; name: string; initials?: string }>(keys.readPrefix(w.ward, w.date)), getMe(config)]);
  const tz = config.timezone;
  const byInitials = new Map(rows.map((r) => [r.value.initials ?? '', r.value]));
  const receipts: ReadReceipt[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const id = r.value.initials ?? r.value.name.slice(0, 2).toUpperCase();
    seen.add(id);
    receipts.push({ who: id, name: r.value.name, status: `Read ${localParts(new Date(r.value.at), tz).time}`, tone: 'ok', at: r.value.at });
  }
  // Expected day team: configured staff not yet read (excluding the night nurse who published).
  for (const s of config.staff.slice(1, 5)) {
    if (seen.has(s.id) || byInitials.has(s.id)) continue;
    receipts.push({ who: s.id, name: s.name, status: 'Not yet', tone: 'none' });
  }
  const read = receipts.filter((r) => r.tone === 'ok').length;
  return { receipts, read, total: receipts.length, mine: rows.some((r) => r.key.endsWith(`:${me.accountId}`)) };
}
