/** Async events consumer for long work (seed, unseed, handover, pattern scan). Runs as app, up to 600 s. */
import type { AsyncEvent } from '@forge/events';
import { updateJob, type JobBody } from '../lib/queue';
import { keys, store } from '../lib/kvs';
import { runSeed, runUnseed } from '../services/seed';
import { runHandoverJob } from '../services/handover';
import { scanPatterns } from '../services/patterns';
import { updateJob as setJob } from '../lib/queue';

type Handler = (body: JobBody) => Promise<unknown>;

const releaseSample = () => store.del(keys.lock('sample')).catch(() => undefined);

const handlers: Partial<Record<JobBody['type'], Handler>> = {
  seed: (b) => runSeed(b.jobId).finally(releaseSample),
  unseed: (b) => runUnseed(b.jobId).finally(releaseSample),
  patternScan: async (b) => {
    if (b.jobId) await setJob(b.jobId, { status: 'running', progress: 0.3, steps: [{ label: 'Reading incidents', state: 'done' }, { label: 'Looking for patterns', state: 'active' }] });
    const r = await scanPatterns();
    if (b.jobId) await setJob(b.jobId, { status: 'done', progress: 1, steps: [{ label: 'Reading incidents', state: 'done' }, { label: 'Looking for patterns', state: 'done' }], result: r ?? { skipped: true } });
  },
  handover: (b) => runHandoverJob(b as { jobId: string; ward?: string; shiftDate?: string }),
};

export function registerJob(type: JobBody['type'], h: Handler) {
  handlers[type] = h;
}

export async function jobWorker(event: AsyncEvent) {
  const body = event.body as unknown as JobBody;
  const h = handlers[body?.type];
  if (!h) {
    console.warn(`[safeshift] unknown job type ${String(body?.type)}`);
    return;
  }
  const t0 = Date.now();
  try {
    await h(body);
    console.log(`[safeshift] job ${body.type} ${body.jobId} done in ${Date.now() - t0} ms`);
  } catch (e) {
    console.error(`[safeshift] job ${body.type} ${body.jobId} failed`, e instanceof Error ? e.message : String(e));
    if (body.jobId) {
      await updateJob(body.jobId, { status: 'error', error: 'The job failed. Try again in a moment.' }).catch(() => undefined);
    }
  }
}
