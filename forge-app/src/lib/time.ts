/** Timezone-aware date helpers (no external deps). Dates are 'YYYY-MM-DD', times 'HH:MM'. */
export interface LocalParts {
  date: string;
  time: string;
  hour: number;
  minute: number;
  weekday: number; // 0 = Sunday
}

export function localParts(at: Date, tz: string): LocalParts {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });
  const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
  const hour = Number(p.hour) % 24;
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(String(p.weekday));
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    time: `${String(hour).padStart(2, '0')}:${p.minute}`,
    hour,
    minute: Number(p.minute),
    weekday: wd,
  };
}

function offsetMinutes(at: Date, tz: string): number {
  const p = localParts(at, tz);
  const [y, m, d] = p.date.split('-').map(Number);
  const asUtc = Date.UTC(y, m - 1, d, p.hour, p.minute);
  return Math.round((asUtc - Math.floor(at.getTime() / 60000) * 60000) / 60000);
}

/** Local wall-clock date + time in `tz` → Date. */
export function zoned(date: string, time: string, tz: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let t = guess - offsetMinutes(new Date(guess), tz) * 60000;
  t = guess - offsetMinutes(new Date(t), tz) * 60000;
  return new Date(t);
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function fmtDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS[wd]} ${d} ${MONTHS[m - 1]}`;
}

export function fmtShort(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

export function fmtMonthDay(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

export function monthName(date: string): string {
  const m = Number(date.split('-')[1]);
  return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1];
}

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Minutes from `now` to `target` on a 24h clock, wrapping past midnight. */
export function minutesUntil(now: string, target: string): number {
  let diff = toMinutes(target) - toMinutes(now);
  if (diff < -12 * 60) diff += 24 * 60;
  return diff;
}

/** Sort key for a time inside a shift that starts at 07:00 or 19:00 (so 23:00 sorts before 02:00 on nights). */
export function shiftSortKey(hhmm: string, shift: 'day' | 'night'): number {
  const start = shift === 'night' ? 19 * 60 : 7 * 60;
  return (toMinutes(hhmm) - start + 24 * 60) % (24 * 60);
}

export const daysBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 86400000;
