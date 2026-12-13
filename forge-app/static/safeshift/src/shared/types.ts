// generated — edit forge-app/src/shared/types.ts (npm run sync:types)
/**
 * Shared DTOs for the SafeShift backend and the Pulse UI.
 * Source of truth: forge-app/src/shared/types.ts — `npm run sync:types` copies it to the UI.
 * Patients are always bed number + initials. Never add names, dates of birth or hospital numbers.
 */

export type Severity = 'critical' | 'high' | 'medium' | 'low';
export type Kind = 'patient' | 'note' | 'task' | 'incident' | 'handover';
export type ShiftName = 'day' | 'night';
export type FlagKind = 'fall' | 'med' | 'near';
export type FlagStatus = 'open' | 'reported' | 'dismissed';
export type IncidentType = 'fall' | 'med' | 'near' | 'pressure' | 'other';
export type Harm = 'none' | 'low' | 'moderate' | 'severe';
export type TaskState = 'due' | 'overdue' | 'next' | 'done';

export interface Flag {
  kind: FlagKind;
  label: string;
  type: string;
  /** percent */
  confidence: number;
  /** exact substring of the note text */
  phrase: string;
  status: FlagStatus;
  incidentKey?: string;
  source: 'rules' | 'llm';
}

export interface IncidentProps {
  type: IncidentType;
  harm: Harm;
  noteKey?: string;
  /** ISO timestamp; drives all charts (Jira `created` can't be back-dated) */
  occurredAt: string;
  anonymous: boolean;
  patternId?: string;
  /** free-form subtype label e.g. "Fall · unwitnessed" */
  label?: string;
  bed?: string;
}

/** The `safeshift` issue entity property. */
export interface SsProps {
  v: 1;
  kind: Kind;
  ward: string;
  shift: ShiftName;
  /** YYYY-MM-DD: the date the shift started */
  shiftDate: string;
  bed?: string;
  initials?: string;
  // patient
  age?: number;
  risk?: Severity;
  score?: number;
  news2?: number;
  why?: string;
  tags?: string[];
  next?: string;
  due?: string;
  /** staff initials (staff, not patients) */
  nurse?: string;
  // note
  time?: string;
  by?: string;
  flag?: Flag;
  // task
  taskState?: TaskState;
  // incident
  incident?: IncidentProps;
  sample?: boolean;
}

export interface Ward {
  id: string;
  name: string;
  type: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  hue: number;
}

export type Clock =
  | { mode: 'demo'; now: string; handoverAt: string; shiftDate: string; anchor: string }
  | { mode: 'live'; handoverAt: string };

export interface AppConfig {
  projectKey: string;
  projectId: string;
  taskTypeId: string;
  wards: Ward[];
  defaultWard: string;
  confluence?: { spaceId: string; spaceKey: string; parentPageId?: string };
  jsm?: { serviceDeskId: string; requestTypeId: string; projectKey: string };
  incidentMode: 'jsm' | 'jira';
  safetyLeads: string[];
  clock: Clock;
  timezone: string;
  staff: StaffMember[];
  seededAt?: string;
  /** https://<site>.atlassian.net, read from serverInfo at setup */
  siteUrl?: string;
}

export type JobType = 'seed' | 'unseed' | 'handover' | 'patternScan';
export type StepState = 'done' | 'active' | 'pending';

export interface Job<R = unknown> {
  id: string;
  type: JobType;
  status: 'queued' | 'running' | 'done' | 'error';
  progress: number;
  steps: { label: string; state: StepState; count?: string }[];
  result?: R;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

/* ---------------- UI DTOs ---------------- */

export interface ShiftHeader {
  ward: string;
  wardType: string;
  shift: 'Night shift' | 'Day shift';
  shiftDate: string;
  dates: string;
  now: string;
  handoverAt: string;
  minutesLeft: number;
  totalPatients: number;
  watchCount: number;
  notesTotal: number;
  notesReviewed: number;
  tasksDone: number;
  tasksTotal: number;
  readinessPct: number;
  flagsLeft: number;
  demo: boolean;
}

export interface PatientDTO {
  key: string;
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

export interface NoteFlagDTO {
  kind: FlagKind;
  label: string;
  type: string;
  confidence: number;
  status: FlagStatus;
  incidentKey?: string;
  source: 'rules' | 'llm';
}

export interface NoteDTO {
  key: string;
  time: string;
  by: string;
  bed: string;
  initials: string;
  /** text with {curly braces} around the flagged phrase */
  text: string;
  flag?: NoteFlagDTO;
}

export interface TaskDTO {
  key: string;
  time: string;
  what: string;
  bed: string;
  who: string;
  state: TaskState;
  done: boolean;
}

export interface KpiDTO {
  id: string;
  icon: string;
  label: string;
  value: number;
  delta: string;
  tone: 'bad' | 'good' | 'flat';
  trend: number[];
  color: string;
}

export interface MeDTO {
  accountId: string;
  name: string;
  first: string;
  initials: string;
  isSafetyLead: boolean;
}

export interface SafetyAlertDTO {
  id: string;
  title: string;
  headline: string;
  rest: string;
  body: string;
  /** 14 days, count per day (oldest → newest) */
  days: number[];
  from: string;
  to: string;
  stats: { value: string; label: string }[];
  actions: string[];
  approvedBy?: string;
  approvedOn?: string;
}

export interface ShiftBundle {
  header: ShiftHeader;
  patients: PatientDTO[];
  notes: NoteDTO[];
  tasks: TaskDTO[];
  kpis: KpiDTO[];
  me: MeDTO;
  staff: Record<string, StaffMember>;
  wards: Ward[];
  summary: { text: string; source: 'llm' | 'rules' };
  alerts: SafetyAlertDTO[];
  sample: boolean;
  detection: 'llm' | 'rules' | 'none';
  incidentMode: 'jsm' | 'jira';
}

/* ---------------- Incidents ---------------- */

export interface IncidentPrefill {
  noteKey: string;
  type: string;
  incidentType: IncidentType;
  when: string;
  where: string;
  what: string;
  done: { label: string; checked: boolean }[];
  harm: Harm;
  aiFields: string[];
  patternWarning?: string;
  source: 'llm' | 'rules';
  bed: string;
  initials: string;
  existingKey?: string;
}

export interface IncidentInput {
  noteKey: string;
  type: string;
  incidentType?: IncidentType;
  harm: Harm;
  what: string;
  when: string;
  where: string;
  done: { label: string; checked: boolean }[];
  anonymous: boolean;
}

export interface IncidentResult {
  key: string;
  url: string;
  mode: 'jsm' | 'jira';
  duplicate: boolean;
  note?: string;
}

/* ---------------- Handover ---------------- */

export interface WatchCard {
  bed: string;
  initials: string;
  risk: Severity;
  summary: string;
  action: string;
}

export interface DocRow {
  key: string;
  what: string;
  status: string;
}

export type HandoverSection =
  | { kind: 'alert'; title: string; icon: 'siren'; lead: string; body: string }
  | { kind: 'cards'; title: string; icon: 'eye'; cards: WatchCard[] }
  | { kind: 'rows'; title: string; icon: 'list-todo' | 'shield-alert'; rows: DocRow[] }
  | { kind: 'text'; title: string; body: string };

export interface HandoverDraft {
  id: string;
  ward: string;
  shift: ShiftName;
  shiftDate: string;
  title: string;
  subtitle: string;
  meta: string;
  sections: HandoverSection[];
  source: 'llm' | 'template';
  createdAt: string;
}

export interface PublishedHandover {
  ward: string;
  shiftDate: string;
  pageId?: string;
  url: string | null;
  inApp: boolean;
  title: string;
  publishedAt: string;
  /** HH:MM in the site timezone (demo clock in demo mode). */
  publishedAtLabel?: string;
  publishedBy: string;
  publishedByName: string;
  draft: HandoverDraft;
  version?: number;
}

export interface ReadReceipt {
  who: string;
  name: string;
  status: string;
  tone: 'ok' | 'neutral' | 'none';
  at?: string;
}

/* ---------------- Patterns & trends ---------------- */

export type PatternStatus = 'needs-review' | 'in-handovers' | 'watching' | 'dismissed' | 'resolved';

export interface Pattern {
  id: string;
  type: IncidentType;
  wards: string[];
  shift: ShiftName;
  severity: Severity | 'watching';
  status: PatternStatus;
  prevStatus?: PatternStatus;
  title: string;
  detail: string;
  alertText: string;
  alertEdited?: boolean;
  count: number;
  c30: number;
  unit: string;
  baseline: number;
  bars: number[];
  /** 14 entries, oldest → newest */
  days: number[];
  incidentKeys: string[];
  firstSeen: string;
  lastSeen: string;
  inputHash?: string;
  copySource?: 'llm' | 'template';
  approvedBy?: string;
  approvedByName?: string;
  approvedOn?: string;
  expiresAt?: string;
  watchingSince?: string;
  dismissedAt?: string;
  dismissedCount?: number;
  stats?: { value: string; label: string }[];
  belowSince?: string;
}

export type LeadRange = '7d' | '30d' | '8w';

export interface WeeklyRow {
  week: string;
  falls: number;
  medication: number;
  nearMiss: number;
  pressure: number;
}

export interface HeatGridDTO {
  rows: string[];
  cols: string[];
  values: number[][];
}

export interface LeadDashboard {
  range: LeadRange;
  kpis: KpiDTO[];
  weekly: WeeklyRow[];
  heat: HeatGridDTO;
  total: number;
  computedAt: string;
}

export interface LearningSummaryDTO {
  label: string;
  title: string;
  body: string;
  actions: string[];
  basedOn: string;
  shareWith: string[];
  source: 'llm' | 'template';
  generatedAt: string;
}

export interface AskAnswer {
  question: string;
  answer: string;
  sources: { key: string; title: string }[];
  source: 'llm' | 'rules';
}

/* ---------------- Resolver envelope ---------------- */

export interface UserError {
  code: string;
  message: string;
  hint?: string;
  validValues?: string[];
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: UserError };
