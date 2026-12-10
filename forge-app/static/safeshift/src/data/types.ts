/** Shared types for SafeShift sample data. In Forge these map to Jira / JSM / Confluence objects. */

export type Severity = "critical" | "high" | "medium" | "low"
export type NurseId = "RF" | "EA" | "KO" | "AM" | "AD" | "YB"

export interface Nurse {
  id: NurseId
  name: string
  role: string
  /** Hue for the generated avatar colour */
  hue: number
}

export interface Patient {
  bed: string
  /** Initials only — never a full name */
  initials: string
  age: number
  risk: Severity
  /** 0–100 composite risk used for the meter */
  score: number
  news2: number
  why: string
  tags: string[]
  next: string
  due: string
  nurse: NurseId
}

export type FlagKind = "fall" | "med" | "near"

export interface NoteFlag {
  kind: FlagKind
  label: string
  type: string
  /** Agent confidence, percent */
  confidence: number
}

export interface ShiftNote {
  id: number
  time: string
  by: NurseId
  bed: string
  initials: string
  /** Text with {curly braces} around the phrase the agent highlighted */
  text: string
  flag?: NoteFlag
}

export type TaskState = "due" | "overdue" | "next"
export interface Task {
  time: string
  what: string
  bed: string
  who: NurseId
  state: TaskState
}

export interface WatchCard {
  bed: string
  initials: string
  risk: Severity
  summary: string
  action: string
}

export interface DocRow {
  key: string
  what: string
  status: "Overdue" | "Sent" | string
}

export type HandoverSection =
  | { kind: "alert"; title: string; icon: "siren"; lead: string; body: string }
  | { kind: "cards"; title: string; icon: "eye"; cards: WatchCard[] }
  | { kind: "rows"; title: string; icon: "list-todo" | "shield-alert"; rows: DocRow[] }

export interface Pattern {
  id: string
  severity: Severity | "watching"
  status: "in-handovers" | "needs-review" | "watching"
  title: string
  count: number
  unit: string
  detail: string
  bars: number[]
  approvedBy?: NurseId
  approvedOn?: string
  watchingSince?: string
}

export interface ChatMessage {
  from: "me" | "agent"
  /** **bold** segments are rendered as <b> */
  text: string
}
