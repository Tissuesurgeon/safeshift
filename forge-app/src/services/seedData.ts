/**
 * SAMPLE DATA ONLY. Every patient is made up and shown as bed number + initials.
 * No names, dates of birth, hospital numbers or other identifiers.
 *
 * Seed ↔ pattern contract (prompt 10): with the rule `c14 >= 3 && c14 >= 2 * max(baseline14, 0.5)` this history
 * yields exactly two patterns: Ward B night falls (c14 = 4, c30 = 5) and Ward C night late insulin (c14 = 3).
 * Every other (type, ward, shift) group has at most 2 incidents in the last 14 days.
 */
import type { Harm, IncidentType, Severity } from '../shared/types';

export interface SeedPatient {
  bed: string;
  initials: string;
  age: number;
  risk: Severity;
  score: number;
  news2: number;
  why: string;
  tags: string[];
  next: string;
  due: string;
  nurse: string;
}

export const SEED_PATIENTS: SeedPatient[] = [
  { bed: '07', initials: 'M.A.', age: 82, risk: 'critical', score: 92, news2: 4, why: 'Unwitnessed fall at 02:10 · on blood thinners', tags: ['Falls risk', 'Anticoagulant'], next: 'Neuro obs hourly', due: '07:00', nurse: 'EA' },
  { bed: '12', initials: 'K.O.', age: 67, risk: 'high', score: 78, news2: 6, why: 'NEWS2 up 3 → 6 · on 2L oxygen', tags: ['Deteriorating'], next: 'Repeat obs', due: '07:30', nurse: 'RF' },
  { bed: '03', initials: 'E.B.', age: 74, risk: 'high', score: 71, news2: 3, why: 'New confusion · tried to climb bed rail', tags: ['Falls risk', 'Delirium?'], next: '1:1 if staff allow', due: 'Now', nurse: 'AM' },
  { bed: '15', initials: 'A.D.', age: 58, risk: 'high', score: 64, news2: 2, why: 'Insulin given 1h40 late · BG 14.2 → 9.8', tags: ['Diabetes'], next: 'BG before breakfast', due: '07:30', nurse: 'KO' },
  { bed: '09', initials: 'S.N.', age: 45, risk: 'medium', score: 46, news2: 2, why: 'Post-op day 1 · pain 6/10 at rest', tags: ['Post-op'], next: 'Pain review', due: '06:30', nurse: 'RF' },
  { bed: '01', initials: 'F.K.', age: 88, risk: 'medium', score: 41, news2: 1, why: 'Pressure area · turn every 2h', tags: ['Skin'], next: 'Turn + skin check', due: '06:40', nurse: 'AD' },
  { bed: '11', initials: 'J.M.', age: 39, risk: 'low', score: 18, news2: 0, why: 'Medically fit · waiting on discharge letter', tags: ['Discharge'], next: 'Chase letter', due: '09:00', nurse: 'RF' },
  { bed: '16', initials: 'P.A.', age: 51, risk: 'low', score: 12, news2: 0, why: 'Stable · IV antibiotics day 3', tags: ['IV abx'], next: 'IV dose', due: '08:00', nurse: 'YB' },
];

export interface SeedNote {
  time: string;
  by: string;
  bed: string;
  initials: string;
  /** {curly braces} mark the phrase a reviewer would flag (stripped before saving) */
  text: string;
  expect?: 'fall' | 'med' | 'near';
}

export const SEED_NOTES: SeedNote[] = [
  { time: '19:45', by: 'RF', bed: '11', initials: 'J.M.', text: 'Handover received. Medically fit, discharge letter still pending from the team. Settled, eating and drinking well.' },
  { time: '20:30', by: 'EA', bed: '16', initials: 'P.A.', text: 'IV antibiotics given on time at 20:00. Cannula site clean, no redness. Obs within normal range.' },
  { time: '21:15', by: 'KO', bed: '15', initials: 'A.D.', text: 'BG 8.4 before supper. Evening insulin dose prescribed for 22:00.' },
  { time: '22:10', by: 'AM', bed: '01', initials: 'F.K.', text: 'Repositioned onto left side. Skin check done, heels intact. Drinking 150 ml per hour.' },
  { time: '23:00', by: 'RF', bed: '09', initials: 'S.N.', text: 'Post-op day 1. Wound dressing dry and intact. Pain 3/10 after paracetamol.' },
  { time: '23:50', by: 'EA', bed: '07', initials: 'M.A.', text: 'Settled for the night. Bed at lowest height, call bell within reach. Asked to call before getting up.' },
  { time: '00:15', by: 'YB', bed: '12', initials: 'K.O.', text: 'SpO2 95% on 2L. Sleeping in short spells. Fluid balance chart up to date.' },
  { time: '00:40', by: 'AD', bed: '01', initials: 'F.K.', text: 'Turned 2-hourly, sacrum skin intact. Next turn due 02:40.' },
  { time: '01:20', by: 'RF', bed: '12', initials: 'K.O.', text: 'NEWS2 up from 3 to 6. RR 24, SpO2 93% on 2L. Outreach team reviewed, plan to repeat obs in 1 hour.' },
  { time: '02:14', by: 'EA', bed: '07', initials: 'M.A.', expect: 'fall', text: '{Found M.A. on the floor beside her bed at 02:10}, says she was trying to get to the toilet. No obvious injury, small bruise on left forearm. Doctor informed, neuro obs started.' },
  { time: '02:40', by: 'AD', bed: '01', initials: 'F.K.', text: 'Turned to right side. Sacrum skin intact, slight redness on left heel, barrier cream applied.' },
  { time: '03:05', by: 'AM', bed: '03', initials: 'E.B.', expect: 'near', text: 'E.B. more confused than at start of shift, pulling at cannula. {Nearly climbed over the bed rail} — caught in time. Family called, no 1:1 available.' },
  { time: '04:10', by: 'RF', bed: '11', initials: 'J.M.', text: 'Slept well. No concerns overnight.' },
  { time: '04:30', by: 'KO', bed: '15', initials: 'A.D.', expect: 'med', text: 'Insulin due 22:00 was {given at 23:40} — pump alarm missed during a busy med round. BG 14.2, rechecked 9.8 at 04:15.' },
  { time: '05:45', by: 'YB', bed: '09', initials: 'S.N.', text: 'Pain 6/10 at rest. PRN oral analgesia given 05:30, review at 06:30.' },
  { time: '06:00', by: 'EA', bed: '07', initials: 'M.A.', text: 'Neuro obs stable since 02:30. GCS 15, pupils equal and reactive. Bruise on left forearm unchanged.' },
];

export interface SeedTask {
  time: string;
  what: string;
  bed: string;
  who: string;
  done: boolean;
}

export const SEED_TASKS: SeedTask[] = [
  { time: '02:00', what: 'Neuro obs', bed: '07', who: 'EA', done: true },
  { time: '04:00', what: 'Turn + skin check', bed: '01', who: 'AM', done: true },
  { time: '04:15', what: 'Blood glucose recheck', bed: '15', who: 'KO', done: true },
  { time: '05:00', what: 'Fluid balance total', bed: '12', who: 'RF', done: true },
  { time: '06:00', what: 'Turn + skin check', bed: '01', who: 'AD', done: false },
  { time: '06:30', what: 'Pain review', bed: '09', who: 'YB', done: false },
  { time: '07:00', what: 'Neuro obs', bed: '07', who: 'EA', done: false },
  { time: '07:30', what: 'Repeat obs (NEWS2)', bed: '12', who: 'RF', done: false },
  { time: '07:30', what: 'Blood glucose', bed: '15', who: 'KO', done: false },
  { time: '08:00', what: 'IV antibiotics', bed: '16', who: 'YB', done: false },
  { time: '09:00', what: 'Chase discharge letter', bed: '11', who: 'RF', done: false },
];

/** [daysAgo (from the demo date), local time, ward, type, harm] */
export type SeedIncident = [number, string, string, IncidentType, Harm];

export const SEED_INCIDENTS_RECENT: SeedIncident[] = [
  // Pattern 1 — Ward B night falls: 4 in 14 days (+1 at day 22 → 5 in 30 days)
  [2, '01:40', 'Ward B', 'fall', 'low'],
  [5, '02:20', 'Ward B', 'fall', 'low'],
  [9, '01:15', 'Ward B', 'fall', 'none'],
  [12, '03:30', 'Ward B', 'fall', 'low'],
  [22, '02:05', 'Ward B', 'fall', 'low'],
  // Pattern 2 — Ward C night late insulin: 3 in 14 days, none before
  [3, '22:40', 'Ward C', 'med', 'low'],
  [8, '23:10', 'Ward C', 'med', 'none'],
  [13, '22:25', 'Ward C', 'med', 'low'],
  // Other incidents in the last 14 days (≤ 1 per type × ward × shift)
  [1, '10:30', 'Ward A', 'near', 'none'],
  [2, '15:20', 'Ward D', 'pressure', 'low'],
  [3, '09:10', 'Ward B', 'med', 'none'],
  [4, '20:45', 'Step-down', 'near', 'none'],
  [4, '11:50', 'Ward D', 'near', 'none'],
  [6, '04:50', 'Ward D', 'fall', 'low'],
  [6, '23:40', 'Ward B', 'near', 'none'],
  [7, '13:40', 'Ward C', 'fall', 'none'],
  [9, '14:30', 'Step-down', 'med', 'low'],
  [10, '00:30', 'Ward A', 'med', 'low'],
  [11, '17:15', 'Ward B', 'near', 'none'],
  [13, '05:20', 'Ward C', 'near', 'none'],
  // Weeks 3–8
  [15, '08:40', 'Ward A', 'fall', 'low'],
  [16, '21:30', 'Ward D', 'med', 'none'],
  [17, '03:50', 'Step-down', 'fall', 'low'],
  [18, '12:10', 'Ward C', 'pressure', 'low'],
  [19, '01:25', 'Ward D', 'near', 'none'],
  [20, '16:45', 'Ward B', 'pressure', 'low'],
  [23, '10:05', 'Ward A', 'near', 'none'],
  [24, '22:50', 'Ward B', 'med', 'low'],
  [25, '02:40', 'Ward C', 'fall', 'moderate'],
  [27, '14:15', 'Ward D', 'fall', 'low'],
  [28, '05:35', 'Ward A', 'pressure', 'none'],
  [30, '19:50', 'Ward C', 'near', 'none'],
  [31, '11:20', 'Ward B', 'fall', 'low'],
  [33, '00:15', 'Ward D', 'pressure', 'low'],
  [35, '09:45', 'Step-down', 'near', 'none'],
  [36, '23:55', 'Ward A', 'fall', 'low'],
  [38, '15:40', 'Ward C', 'med', 'none'],
  [40, '04:10', 'Ward B', 'near', 'none'],
  [42, '13:00', 'Ward D', 'med', 'low'],
  [44, '20:20', 'Ward A', 'med', 'none'],
  [46, '06:30', 'Ward C', 'pressure', 'low'],
  [48, '10:50', 'Ward B', 'med', 'none'],
  [50, '02:55', 'Ward D', 'fall', 'moderate'],
  [52, '17:30', 'Ward A', 'near', 'none'],
  [54, '21:10', 'Step-down', 'pressure', 'low'],
];

/** Older history (weeks 9–16) so "vs previous 8 weeks" has a real baseline. Deterministic. */
export function olderIncidents(): SeedIncident[] {
  const wards = ['Ward A', 'Ward B', 'Ward C', 'Ward D', 'Step-down'];
  const types: IncidentType[] = ['fall', 'near', 'near', 'med', 'pressure', 'fall'];
  const harms: Harm[] = ['none', 'low', 'none', 'low', 'low', 'moderate'];
  let s = 20261214;
  const rnd = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const out: SeedIncident[] = [];
  for (let i = 0; i < 32; i++) {
    const daysAgo = 57 + Math.floor(rnd() * 55);
    const hh = Math.floor(rnd() * 24);
    const mm = Math.floor(rnd() * 12) * 5;
    out.push([
      daysAgo,
      `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
      wards[Math.floor(rnd() * wards.length)],
      types[Math.floor(rnd() * types.length)],
      harms[Math.floor(rnd() * harms.length)],
    ]);
  }
  return out;
}

export const allSeedIncidents = (): SeedIncident[] => [...SEED_INCIDENTS_RECENT, ...olderIncidents()];

export const TYPE_LABEL: Record<IncidentType, string> = {
  fall: 'Fall',
  med: 'Medication',
  near: 'Near miss',
  pressure: 'Pressure ulcer',
  other: 'Other',
};

const DESCRIPTIONS: Record<IncidentType, string> = {
  fall: 'Patient found on the floor beside the bed. Observations started and doctor informed.',
  med: 'Scheduled medicine given later than prescribed. Blood glucose monitored and doctor informed.',
  near: 'Possible harm caught in time. No injury. Team reminded of the safety check.',
  pressure: 'New pressure area found at skin check. Repositioning plan updated.',
  other: 'Safety event recorded for review.',
};

export const sampleDescription = (type: IncidentType) =>
  `Sample incident (history). ${DESCRIPTIONS[type]} Beds and initials only — all data is made up.`;

export const stripMarkers = (t: string) => t.replace(/[{}]/g, '');
export const markedPhrase = (t: string) => /\{([^}]+)\}/.exec(t)?.[1];
