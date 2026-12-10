/** Jira issue created/updated → re-check SafeShift notes for possible incidents (as app). */
import { getIssue } from '../lib/jira';
import { scanItems } from '../services/detect';
import { toIssueLike } from '../services/ward';

interface IssueEvent {
  issue?: { key?: string; fields?: { labels?: string[] } };
  changelog?: { items?: { field?: string }[] };
}

export async function onNoteEvent(event: IssueEvent) {
  const key = event?.issue?.key;
  if (!key) return;
  const labels = event.issue?.fields?.labels;
  if (labels && !labels.includes('ss-note')) return;
  // Only react to text changes on updates.
  const items = event.changelog?.items;
  if (items && items.length && !items.some((i) => ['description', 'summary', 'labels'].includes(String(i.field)))) return;
  try {
    const issue = await getIssue(key, ['summary', 'description', 'labels', 'status'], { asApp: true });
    if (!(issue.fields.labels ?? []).includes('ss-note')) return;
    const like = toIssueLike(issue);
    if (!like || like.props.kind !== 'note') return;
    if (like.props.flag && like.props.flag.status !== 'open') return;
    const r = await scanItems([like], { asApp: true });
    console.log(`[safeshift] trigger scan ${key} changed=${r.changed} source=${r.source}`);
  } catch (e) {
    console.warn(`[safeshift] trigger scan failed for ${key}`, e instanceof Error ? e.message : '');
  }
}
