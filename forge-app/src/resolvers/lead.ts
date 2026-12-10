import type Resolver from '@forge/resolver';
import { wrap } from '../lib/errors';
import { getLearning, shareLearning } from '../services/learning';
import { exportCsv, getLeadDashboard } from '../services/trends';

type P = Record<string, unknown>;

export function registerLead(r: Resolver) {
  r.define('lead.dashboard', ({ payload }) => wrap(() => getLeadDashboard({ range: (payload as P)?.range })));
  r.define('lead.learning', ({ payload }) => wrap(() => getLearning({ regenerate: (payload as P)?.regenerate })));
  r.define('lead.shareLearning', () => wrap(() => shareLearning()));
  r.define('trends.exportCsv', ({ payload }) => wrap(() => exportCsv({ range: (payload as P)?.range })));
}
