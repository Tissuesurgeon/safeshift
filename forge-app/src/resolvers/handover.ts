import type Resolver from '@forge/resolver';
import { wrap } from '../lib/errors';
import { requireConfig, resolveWard } from '../lib/config';
import { currentShift } from '../lib/clock';
import { startJob } from '../lib/queue';
import { handoverSteps } from '../services/handover';
import { ack, getHandover, publish, reads } from '../services/publish';
import { ask } from '../services/ask';

type P = Record<string, unknown>;

export function registerHandover(r: Resolver) {
  r.define('handover.start', ({ payload }) =>
    wrap(async () => {
      const config = await requireConfig();
      const p = (payload ?? {}) as P;
      const ward = resolveWard(config, p.ward);
      const shiftDate = typeof p.shiftDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.shiftDate) ? p.shiftDate : currentShift(config).shiftDate;
      const jobId = await startJob('handover', handoverSteps({ notes: 0, tasks: 0 }), { ward: ward.name, shiftDate });
      return { jobId };
    }),
  );
  r.define('handover.get', ({ payload }) => wrap(() => getHandover((payload ?? {}) as P)));
  r.define('handover.publish', ({ payload }) => wrap(() => publish((payload ?? {}) as P)));
  r.define('handover.ack', ({ payload }) => wrap(() => ack((payload ?? {}) as P)));
  r.define('ask', ({ payload }) => wrap(() => ask((payload ?? {}) as P)));
  r.define('handover.reads', ({ payload }) => wrap(() => reads((payload ?? {}) as P)));
}
