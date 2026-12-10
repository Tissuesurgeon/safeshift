import type Resolver from '@forge/resolver';
import { wrap } from '../lib/errors';
import { getIssue } from '../lib/jira';
import { assertKey } from '../lib/jql';
import { scanNotes } from '../services/detect';
import { create, dismiss, prefill, restore } from '../services/incidents';
import { toIssueLike } from '../services/ward';
import type { IncidentInput } from '../shared/types';

type P = Record<string, unknown>;

export function registerIncidents(r: Resolver) {
  r.define('notes.scan', ({ payload }) => wrap(() => scanNotes({ ward: (payload as P)?.ward as string })));
  r.define('incident.prefill', ({ payload }) => wrap(() => prefill(payload as P)));
  r.define('incident.create', ({ payload }) => wrap(() => create(payload as Partial<IncidentInput>)));
  r.define('flag.dismiss', ({ payload }) => wrap(() => dismiss(payload as P)));
  r.define('flag.restore', ({ payload }) => wrap(() => restore(payload as P)));
  r.define('issue.safeshift', ({ payload, context }) =>
    wrap(async () => {
      const ctx = context as { extension?: { issue?: { key?: string } } };
      const raw = (payload as P)?.key ?? ctx.extension?.issue?.key;
      let key: string;
      try {
        key = assertKey(raw);
      } catch {
        return { isSafeShift: false };
      }
      const issue = await getIssue(key, ['summary', 'labels', 'status'], {});
      const like = toIssueLike(issue);
      if (!like) return { isSafeShift: false };
      const p = like.props;
      return {
        isSafeShift: true,
        kind: p.kind,
        key,
        summary: like.summary,
        bed: p.bed,
        initials: p.initials,
        ward: p.ward,
        shift: p.shift,
        time: p.time ?? p.due,
        risk: p.risk,
        flag: p.flag
          ? { kind: p.flag.kind, label: p.flag.label, type: p.flag.type, confidence: p.flag.confidence, status: p.flag.status, incidentKey: p.flag.incidentKey, source: p.flag.source }
          : undefined,
        incident: p.incident ? { type: p.incident.type, harm: p.incident.harm, label: p.incident.label, occurredAt: p.incident.occurredAt } : undefined,
      };
    }),
  );
}
