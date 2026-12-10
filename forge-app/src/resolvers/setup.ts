import type Resolver from '@forge/resolver';
import { AppError, wrap } from '../lib/errors';
import { getJob, startJob } from '../lib/queue';
import { SEED_STEPS, UNSEED_STEPS } from '../services/seed';
import * as setup from '../services/setup';
import { requireConfig } from '../lib/config';

type P = Record<string, unknown>;

export function registerSetup(r: Resolver) {
  r.define('setup.status', () => wrap(() => setup.status()));
  r.define('setup.options', () => wrap(() => setup.options()));
  r.define('setup.requestTypes', ({ payload }) =>
    wrap(async () => {
      const id = String((payload as P)?.serviceDeskId ?? '');
      if (!/^\d+$/.test(id)) throw new AppError('BAD_INPUT', 'Pick a service desk.');
      return setup.requestTypes(id);
    }),
  );
  r.define('setup.save', ({ payload }) => wrap(() => setup.save(payload as unknown as setup.SaveInput)));
  r.define('setup.safetyLead', ({ payload }) => wrap(() => setup.setSafetyLead((payload as P)?.add !== false)));
  r.define('setup.seed', () =>
    wrap(async () => {
      await setup.requireAdmin();
      await requireConfig();
      return { jobId: await startJob('seed', SEED_STEPS) };
    }),
  );
  r.define('setup.unseed', () =>
    wrap(async () => {
      await setup.requireAdmin();
      await requireConfig();
      return { jobId: await startJob('unseed', UNSEED_STEPS) };
    }),
  );
  r.define('jobs.get', ({ payload }) =>
    wrap(async () => {
      const id = String((payload as P)?.id ?? '');
      if (!/^[a-zA-Z]+-[a-z0-9]+-[a-z0-9]+$/.test(id)) throw new AppError('BAD_INPUT', 'Bad job id.');
      const job = await getJob(id);
      if (!job) throw new AppError('NOT_FOUND', 'Job not found.');
      return job;
    }),
  );
}
