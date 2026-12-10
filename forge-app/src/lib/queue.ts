import { Queue } from '@forge/events';
import type { Job, JobType } from '../shared/types';
import { keys, store } from './kvs';

export interface JobBody {
  type: JobType;
  jobId: string;
  [k: string]: unknown;
}

const queue = new Queue({ key: 'safeshift-jobs' });

export function newJobId(type: JobType): string {
  return `${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Creates the job record in KVS and pushes it to the async queue. */
export async function startJob(
  type: JobType,
  steps: string[],
  extra: Record<string, unknown> = {},
  delayInSeconds?: number,
): Promise<string> {
  const id = newJobId(type);
  const now = new Date().toISOString();
  const job: Job = {
    id,
    type,
    status: 'queued',
    progress: 0,
    steps: steps.map((label) => ({ label, state: 'pending' })),
    createdAt: now,
    updatedAt: now,
  };
  await store.set(keys.job(id), job);
  await queue.push({ body: { type, jobId: id, ...extra }, ...(delayInSeconds ? { delayInSeconds } : {}) });
  return id;
}

export async function updateJob<R>(id: string, patch: Partial<Job<R>>): Promise<Job<R>> {
  const cur = ((await store.get<Job<R>>(keys.job(id))) ?? { id }) as Job<R>;
  const next = { ...cur, ...patch, updatedAt: new Date().toISOString() } as Job<R>;
  await store.set(keys.job(id), next);
  return next;
}

export const getJob = <R>(id: string) => store.get<Job<R>>(keys.job(id));
