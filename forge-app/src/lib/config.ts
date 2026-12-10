import type { AppConfig, StaffMember, Ward } from '../shared/types';
import { AppError } from './errors';
import { keys, store } from './kvs';

export const DEFAULT_WARDS: Ward[] = [
  { id: 'ward-a', name: 'Ward A', type: 'Surgical' },
  { id: 'ward-b', name: 'Ward B', type: 'Medical' },
  { id: 'ward-c', name: 'Ward C', type: 'Medical' },
  { id: 'ward-d', name: 'Ward D', type: 'Elderly care' },
  { id: 'step-down', name: 'Step-down', type: 'High care' },
];

/** Sample staff (first name + last initial; staff, never patients). */
export const DEFAULT_STAFF: StaffMember[] = [
  { id: 'RF', name: 'Richard F.', role: 'Staff nurse', hue: 162 },
  { id: 'EA', name: 'Esi A.', role: 'Staff nurse', hue: 330 },
  { id: 'KO', name: 'Kwame O.', role: 'Day staff nurse', hue: 28 },
  { id: 'AM', name: 'Abena M.', role: 'HCA', hue: 262 },
  { id: 'AD', name: 'Ama D.', role: 'Day charge nurse', hue: 200 },
  { id: 'YB', name: 'Yaw B.', role: 'Day staff nurse', hue: 48 },
];

export const getConfig = () => store.get<AppConfig>(keys.config);

export async function requireConfig(): Promise<AppConfig> {
  const c = await getConfig();
  if (!c || !c.projectKey) {
    throw new AppError(
      'NOT_CONFIGURED',
      'SafeShift is not set up yet.',
      'A Jira admin can set it up in Jira settings → Apps → SafeShift setup.',
    );
  }
  return withDefaults(c);
}

export function withDefaults(c: AppConfig): AppConfig {
  return {
    ...c,
    wards: c.wards?.length ? c.wards : DEFAULT_WARDS,
    staff: c.staff?.length ? c.staff : DEFAULT_STAFF,
    defaultWard: c.defaultWard || 'Ward B',
    timezone: c.timezone || 'UTC',
    safetyLeads: c.safetyLeads ?? [],
    incidentMode: c.incidentMode ?? 'jira',
    clock: c.clock ?? { mode: 'live', handoverAt: '07:00' },
  };
}

export async function saveConfig(c: AppConfig): Promise<AppConfig> {
  await store.set(keys.config, c);
  return c;
}

export async function patchConfig(patch: Partial<AppConfig>): Promise<AppConfig> {
  const cur = await requireConfig();
  return saveConfig({ ...cur, ...patch });
}

/** Resolves a ward name/id/label from input to a configured ward, or throws with the valid list. */
export function resolveWard(config: AppConfig, input?: unknown): Ward {
  const raw = typeof input === 'string' ? input.trim() : '';
  if (!raw) {
    return config.wards.find((w) => w.name === config.defaultWard) ?? config.wards[0];
  }
  const norm = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  const w = config.wards.find(
    (x) => x.name.toLowerCase().replace(/[^a-z0-9]/g, '') === norm || x.id.replace(/[^a-z0-9]/g, '') === norm || norm === x.name.slice(-1).toLowerCase(),
  );
  if (!w) {
    throw new AppError('BAD_INPUT', `Unknown ward "${raw.slice(0, 40)}".`, 'Use one of the configured wards.', config.wards.map((x) => x.name));
  }
  return w;
}
