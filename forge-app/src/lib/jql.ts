/** Safe JQL building: every value is quoted and escaped. Never interpolate raw input. */
export function q(value: string | number): string {
  const s = String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${s}"`;
}

export const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-\d+$/;

export function assertKey(key: unknown): string {
  if (typeof key !== 'string' || !ISSUE_KEY.test(key)) throw new Error('bad key');
  return key;
}

export const wardLabel = (ward: string) => ward.toLowerCase().replace(/[^a-z0-9]+/g, '-');
