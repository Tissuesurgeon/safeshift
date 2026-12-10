/**
 * "Now" for SafeShift. Demo mode pins the seeded shift so a judge who opens the app days later still sees the
 * same ward, notes and patterns. Live mode uses the real time in the site timezone.
 */
import type { AppConfig, ShiftName } from '../shared/types';
import { addDays, fmtDay, localParts, minutesUntil, zoned } from './time';

export interface ShiftClock {
  mode: 'demo' | 'live';
  now: Date;
  nowHHMM: string;
  shift: ShiftName;
  shiftDate: string;
  handoverAt: string;
  minutesLeft: number;
  dates: string;
  /** the shift starting date for the 'night' shift label */
}

export const DEMO_NOW = '06:18';

export function nowFor(config: Pick<AppConfig, 'clock'>): Date {
  return config.clock.mode === 'demo' ? new Date(config.clock.anchor) : new Date();
}

export function currentShift(config: Pick<AppConfig, 'clock' | 'timezone'>): ShiftClock {
  const tz = config.timezone || 'UTC';
  if (config.clock.mode === 'demo') {
    const c = config.clock;
    return {
      mode: 'demo',
      now: new Date(c.anchor),
      nowHHMM: c.now,
      shift: 'night',
      shiftDate: c.shiftDate,
      handoverAt: c.handoverAt,
      minutesLeft: Math.max(0, minutesUntil(c.now, c.handoverAt)),
      dates: `${fmtDay(c.shiftDate)} → ${fmtDay(addDays(c.shiftDate, 1))}`,
    };
  }
  const now = new Date();
  const p = localParts(now, tz);
  let shift: ShiftName;
  let shiftDate: string;
  if (p.hour >= 19) {
    shift = 'night';
    shiftDate = p.date;
  } else if (p.hour < 7) {
    shift = 'night';
    shiftDate = addDays(p.date, -1);
  } else {
    shift = 'day';
    shiftDate = p.date;
  }
  const handoverAt = shift === 'night' ? '07:00' : '19:00';
  return {
    mode: 'live',
    now,
    nowHHMM: p.time,
    shift,
    shiftDate,
    handoverAt,
    minutesLeft: Math.max(0, minutesUntil(p.time, handoverAt)),
    dates: shift === 'night' ? `${fmtDay(shiftDate)} → ${fmtDay(addDays(shiftDate, 1))}` : fmtDay(shiftDate),
  };
}

/** Shift + shift date for a local timestamp (night = 19:00–07:00, dated by its start). */
export function shiftOf(at: Date, tz: string): { shift: ShiftName; shiftDate: string } {
  const p = localParts(at, tz);
  if (p.hour >= 19) return { shift: 'night', shiftDate: p.date };
  if (p.hour < 7) return { shift: 'night', shiftDate: addDays(p.date, -1) };
  return { shift: 'day', shiftDate: p.date };
}

/** Converts a shift-relative "HH:MM" to an absolute Date (times before 07:00 on a night belong to the next day). */
export function shiftTimeToDate(shiftDate: string, shift: ShiftName, hhmm: string, tz: string): Date {
  const h = Number(hhmm.split(':')[0]);
  const date = shift === 'night' && h < 12 ? addDays(shiftDate, 1) : shiftDate;
  return zoned(date, hhmm, tz);
}
