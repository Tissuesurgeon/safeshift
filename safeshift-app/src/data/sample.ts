/**
 * SAMPLE DATA ONLY.
 * Every patient here is made up. Patients are shown as bed numbers + initials only —
 * no names, dates of birth, hospital numbers or other identifying details.
 */
import type {
  ChatMessage, HandoverSection, Nurse, NurseId, Patient, Pattern, ShiftNote, Task,
} from "./types"

export const IS_SAMPLE_DATA = true

export const shift = {
  ward: "Ward B",
  wardType: "Medical",
  shift: "Night shift",
  dates: "Fri 13 Nov → Sat 14 Nov",
  now: "06:18",
  handoverAt: "07:00",
  minutesLeft: 42,
  totalPatients: 18,
  watchCount: 4,
  notesTotal: 16,
  notesReviewedBase: 13,
  tasksDone: 8,
  tasksTotal: 11,
  readinessPct: 62,
}

export const wards = [
  { id: "ward-a", name: "Ward A", type: "Surgical" },
  { id: "ward-b", name: "Ward B", type: "Medical" },
  { id: "ward-c", name: "Ward C", type: "Medical" },
  { id: "ward-d", name: "Ward D", type: "Elderly care" },
  { id: "step-down", name: "Step-down", type: "High care" },
]

export const me: { id: NurseId; name: string; first: string; role: string } = {
  id: "RF", name: "Richard F.", first: "Richard", role: "Staff nurse",
}

export const nurses: Record<NurseId, Nurse> = {
  RF: { id: "RF", name: "Richard F.", role: "Staff nurse", hue: 162 },
  EA: { id: "EA", name: "Esi A.", role: "Staff nurse", hue: 330 },
  KO: { id: "KO", name: "Kwame O.", role: "Day staff nurse", hue: 28 },
  AM: { id: "AM", name: "Abena M.", role: "HCA", hue: 262 },
  AD: { id: "AD", name: "Ama D.", role: "Day charge nurse", hue: 200 },
  YB: { id: "YB", name: "Yaw B.", role: "Day staff nurse", hue: 48 },
}

export const patients: Patient[] = [
  { bed: "07", initials: "M.A.", age: 82, risk: "critical", score: 92, news2: 4, why: "Unwitnessed fall at 02:10 · on blood thinners", tags: ["Falls risk", "Anticoagulant"], next: "Neuro obs hourly", due: "07:00", nurse: "EA" },
  { bed: "12", initials: "K.O.", age: 67, risk: "high", score: 78, news2: 6, why: "NEWS2 up 3 → 6 · on 2L oxygen", tags: ["Deteriorating"], next: "Repeat obs", due: "07:30", nurse: "RF" },
  { bed: "03", initials: "E.B.", age: 74, risk: "high", score: 71, news2: 3, why: "New confusion · tried to climb bed rail", tags: ["Falls risk", "Delirium?"], next: "1:1 if staff allow", due: "Now", nurse: "AM" },
  { bed: "15", initials: "A.D.", age: 58, risk: "high", score: 64, news2: 2, why: "Insulin given 1h40 late · BG 14.2 → 9.8", tags: ["Diabetes"], next: "BG before breakfast", due: "07:30", nurse: "KO" },
  { bed: "09", initials: "S.N.", age: 45, risk: "medium", score: 46, news2: 2, why: "Post-op day 1 · pain 6/10 at rest", tags: ["Post-op"], next: "Pain review", due: "06:30", nurse: "RF" },
  { bed: "01", initials: "F.K.", age: 88, risk: "medium", score: 41, news2: 1, why: "Pressure area · turn every 2h", tags: ["Skin"], next: "Turn + skin check", due: "06:40", nurse: "AD" },
  { bed: "11", initials: "J.M.", age: 39, risk: "low", score: 18, news2: 0, why: "Medically fit · waiting on discharge letter", tags: ["Discharge"], next: "Chase letter", due: "09:00", nurse: "RF" },
  { bed: "16", initials: "P.A.", age: 51, risk: "low", score: 12, news2: 0, why: "Stable · IV antibiotics day 3", tags: ["IV abx"], next: "IV dose", due: "08:00", nurse: "YB" },
]

export const notes: ShiftNote[] = [
  { id: 1, time: "02:14", by: "EA", bed: "07", initials: "M.A.",
    text: "{Found M.A. on the floor beside her bed at 02:10}, says she was trying to get to the toilet. No obvious injury, small bruise on left forearm. Doctor informed, neuro obs started.",
    flag: { kind: "fall", label: "Possible fall", type: "Fall · unwitnessed", confidence: 96 } },
  { id: 2, time: "04:30", by: "KO", bed: "15", initials: "A.D.",
    text: "Insulin due 22:00 was {given at 23:40} — pump alarm missed during a busy med round. BG 14.2, rechecked 9.8 at 04:15.",
    flag: { kind: "med", label: "Possible medication error", type: "Medication · late dose", confidence: 91 } },
  { id: 3, time: "03:05", by: "AM", bed: "03", initials: "E.B.",
    text: "E.B. more confused than at start of shift, pulling at cannula. {Nearly climbed over the bed rail} — caught in time. Family called, no 1:1 available.",
    flag: { kind: "near", label: "Possible near miss", type: "Near miss · fall", confidence: 88 } },
  { id: 4, time: "01:20", by: "RF", bed: "12", initials: "K.O.",
    text: "NEWS2 up from 3 to 6. RR 24, SpO2 93% on 2L. Outreach team reviewed, plan to repeat obs in 1 hour." },
  { id: 5, time: "05:45", by: "YB", bed: "09", initials: "S.N.",
    text: "Pain 6/10 at rest. PRN oral analgesia given 05:30, review at 06:30." },
  { id: 6, time: "00:40", by: "AD", bed: "01", initials: "F.K.",
    text: "Turned 2-hourly, sacrum skin intact. Next turn due 02:40." },
]

export const tasks: Task[] = [
  { time: "06:30", what: "Pain review", bed: "09", who: "YB", state: "due" },
  { time: "06:40", what: "Turn + skin check", bed: "01", who: "AD", state: "overdue" },
  { time: "07:00", what: "Neuro obs", bed: "07", who: "EA", state: "due" },
  { time: "07:30", what: "Repeat obs (NEWS2)", bed: "12", who: "RF", state: "next" },
  { time: "07:30", what: "Blood glucose", bed: "15", who: "KO", state: "next" },
]

/** Overview KPI cards */
export const overviewKpis = [
  { id: "patients", icon: "bed-double", label: "Patients", value: 18, delta: "2 admissions tonight", tone: "flat", trend: [16, 17, 17, 16, 17, 18], color: "var(--muted-foreground)" },
  { id: "watch", icon: "siren", label: "Need close watch", value: 4, delta: "+2 since 19:00", tone: "bad", trend: [1, 1, 2, 2, 3, 4], color: "var(--sev-critical)" },
  { id: "tasks", icon: "list-todo", label: "Open tasks", value: 11, delta: "1 overdue", tone: "bad", trend: [14, 13, 13, 12, 12, 11], color: "var(--sev-high)" },
  { id: "incidents", icon: "shield-alert", label: "Incidents this week", value: 6, delta: "+3 vs last week", tone: "bad", trend: [2, 3, 3, 4, 5, 6], color: "var(--brand-2)" },
] as const

export const liveAlert = {
  headline: "4 falls",
  rest: "on Ward B in 14 days, all on night shift",
  /** 14 days, 1 = a fall that night */
  days: [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0],
  from: "31 Oct",
  to: "Yesterday",
  stats: [
    { value: "3 of 4", label: "01:00–03:00" },
    { value: "81y", label: "average age" },
    { value: "4 of 4", label: "going to toilet" },
  ],
  actions: [
    { icon: "footprints", text: "Toilet rounds at 00:00, 02:00 and 04:00 for patients over 75" },
    { icon: "bed", text: "Beds at lowest height, call bell in reach" },
  ],
}

/** Incident report pre-fill, keyed by note id */
export const incidentPrefill: Record<number, { when: string; where: string; what: string; done: { label: string; checked: boolean }[]; harm: string; pattern?: string }> = {
  1: { when: "14 Nov · 02:10", where: "Ward B · beside bed",
       what: "Patient found on the floor beside her bed at 02:10 while trying to get to the toilet. Fall was not witnessed. Small bruise on left forearm, no other injury seen. Patient is on blood thinners.",
       done: [{ label: "Doctor informed", checked: true }, { label: "Neuro obs started (hourly)", checked: true }, { label: "Family told", checked: false }],
       harm: "low", pattern: "This would be the 5th fall on Ward B in 14 days. It matches the night-shift falls pattern, so the safety lead will see it linked." },
  2: { when: "13 Nov · 22:00", where: "Ward B · Bed 15",
       what: "Insulin due at 22:00 was given at 23:40. The pump alarm was missed during a busy medicine round. Blood glucose 14.2, rechecked at 04:15 and down to 9.8.",
       done: [{ label: "Doctor informed", checked: true }, { label: "Blood glucose rechecked", checked: true }, { label: "Patient told", checked: false }],
       harm: "low", pattern: "2 other late insulin doses on Wards B and C in 3 weeks. The agent has linked them as a possible pattern." },
  3: { when: "14 Nov · 03:05", where: "Ward B · Bed 03",
       what: "Patient more confused than at start of shift and nearly climbed over the bed rail. Caught in time, no fall and no injury. Family called. No 1:1 staff available.",
       done: [{ label: "Bed lowered", checked: true }, { label: "Family told", checked: true }, { label: "1:1 requested", checked: false }],
       harm: "none", pattern: "Near misses count too: this links to the night-shift falls pattern on Ward B." },
}

export const incidentTypes = [
  "Fall · unwitnessed", "Fall · witnessed", "Medication · late dose", "Medication · wrong dose", "Near miss · fall", "Pressure ulcer", "Other",
]

export const harmLevels = [
  { value: "none", label: "None", hint: "no harm" },
  { value: "low", label: "Low", hint: "minor" },
  { value: "moderate", label: "Moderate", hint: "needs care" },
  { value: "severe", label: "Severe", hint: "lasting" },
]

/** Agent run steps while it writes the handover: [label, count] */
export const agentRunSteps: [string, string][] = [
  ["Reading 16 shift notes", "16"],
  ["Checking open tasks", "11"],
  ["Adding safety alerts", "1"],
  ["Writing patient summaries", "4"],
  ["Listing incidents", "2"],
  ["Formatting for Confluence", ""],
]

export const handoverDoc: { title: string; subtitle: string; meta: string; sections: HandoverSection[] } = {
  title: "Ward B handover",
  subtitle: "Night → Day",
  meta: "Sat 14 Nov · 07:00",
  sections: [
    { kind: "alert", title: "Safety alert", icon: "siren", lead: "Falls on night shift.",
      body: "5 falls on Ward B in 14 days, mostly between 01:00 and 03:00, in patients over 75 going to the toilet. Do toilet rounds at 00:00, 02:00 and 04:00, keep beds low and call bells in reach." },
    { kind: "cards", title: "Watch closely", icon: "eye", cards: [
      { bed: "07", initials: "M.A.", risk: "critical", summary: "Unwitnessed fall at 02:10. On blood thinners. Small bruise left forearm.", action: "Neuro obs hourly until 08:00" },
      { bed: "12", initials: "K.O.", risk: "high", summary: "NEWS2 up from 3 to 6. On 2L oxygen. Outreach reviewed at 01:30.", action: "Repeat obs at 07:30" },
      { bed: "03", initials: "E.B.", risk: "high", summary: "New confusion. Nearly climbed over bed rail at 03:05.", action: "Ask for 1:1 · bed low" },
      { bed: "15", initials: "A.D.", risk: "high", summary: "Insulin given 1h40 late. BG 14.2, now 9.8.", action: "Check BG before breakfast" },
    ] },
    { kind: "rows", title: "Still to do", icon: "list-todo", rows: [
      { key: "06:40", what: "Turn + skin check · Bed 01", status: "Overdue" },
      { key: "07:30", what: "Repeat obs · Bed 12", status: "Day nurse" },
      { key: "09:00", what: "Chase discharge letter · Bed 11", status: "Day nurse" },
    ] },
    { kind: "rows", title: "Incidents reported tonight", icon: "shield-alert", rows: [
      { key: "SAFE-142", what: "Fall, unwitnessed · Bed 07", status: "Sent" },
      { key: "SAFE-143", what: "Medicine given late · Bed 15", status: "Sent" },
    ] },
  ],
}

export const dayTeamReads: { who: NurseId; status: string; tone: "ok" | "neutral" | "none" }[] = [
  { who: "AD", status: "Read 07:02", tone: "ok" },
  { who: "YB", status: "Read 07:04", tone: "ok" },
  { who: "KO", status: "Opened", tone: "neutral" },
  { who: "AM", status: "Not yet", tone: "none" },
]

/* ---------- Safety lead ---------- */

export const leadKpis = [
  { id: "inc", icon: "shield-alert", label: "Incidents · 8 weeks", value: 69, delta: "+38% vs previous 8", tone: "bad", trend: [6, 5, 7, 7, 9, 11, 13, 15], color: "var(--sev-critical)" },
  { id: "falls", icon: "person-standing", label: "Falls", value: 22, delta: "Ward B nights = 64%", tone: "bad", trend: [2, 1, 2, 2, 3, 3, 4, 5], color: "var(--sev-high)" },
  { id: "patterns", icon: "radar", label: "Live patterns", value: 3, delta: "1 waiting for you", tone: "flat", trend: [1, 1, 2, 2, 2, 3], color: "var(--brand-2)" },
  { id: "review", icon: "timer", label: "Report to review", value: 4, delta: "hours median · −2h", tone: "good", trend: [9, 8, 7, 6, 5, 4], color: "var(--brand)" },
] as const

export const patterns: Pattern[] = [
  { id: "falls-b", severity: "critical", status: "in-handovers", title: "Night-shift falls on Ward B", count: 5, unit: "falls in 14 days · 4 between 01:00–03:00",
    detail: "All patients over 75, going to the toilet alone. 3 were on blood thinners.", bars: [1, 0, 1, 0, 2, 3, 5], approvedBy: "AD", approvedOn: "9 Nov" },
  { id: "insulin", severity: "high", status: "needs-review", title: "Late insulin on Wards B and C", count: 3, unit: "late doses in 3 weeks",
    detail: "All during the 22:00 medicine round, when pump alarms were missed.", bars: [0, 0, 1, 0, 1, 1, 1] },
  { id: "pressure-d", severity: "watching", status: "watching", title: "Pressure areas on Ward D at weekends", count: 2, unit: "in the last 4 weekends",
    detail: "Not enough to call a pattern yet. The agent will tell you if a third one happens.", bars: [0, 1, 0, 0, 1, 0, 0], watchingSince: "2 Nov" },
]

export const weeklyIncidents = [
  { week: "Sep 21", falls: 2, medication: 1, nearMiss: 3, pressure: 1 },
  { week: "Sep 28", falls: 1, medication: 2, nearMiss: 2, pressure: 1 },
  { week: "Oct 5", falls: 2, medication: 1, nearMiss: 4, pressure: 0 },
  { week: "Oct 12", falls: 2, medication: 2, nearMiss: 3, pressure: 1 },
  { week: "Oct 19", falls: 3, medication: 2, nearMiss: 4, pressure: 1 },
  { week: "Oct 26", falls: 3, medication: 3, nearMiss: 5, pressure: 0 },
  { week: "Nov 2", falls: 4, medication: 3, nearMiss: 6, pressure: 1 },
  { week: "Nov 9", falls: 5, medication: 3, nearMiss: 7, pressure: 1 },
]

export const heatGrid = {
  rows: ["Ward A", "Ward B", "Ward C", "Ward D", "Step-down"],
  cols: ["07–11", "11–15", "15–19", "19–23", "23–03", "03–07"],
  values: [
    [1, 0, 1, 1, 2, 1],
    [0, 1, 1, 2, 6, 4],
    [1, 1, 0, 2, 3, 2],
    [0, 1, 2, 1, 1, 2],
    [0, 0, 1, 0, 1, 1],
  ],
}

export const learningSummary = {
  label: "Draft by SafeShift agent · November learning summary",
  title: "Night-time toilet trips are our biggest falls risk",
  body: "Most falls this month happened between 01:00 and 03:00 when older patients got up to use the toilet on their own. Night shifts on Ward B run with one fewer nurse after 01:00, and call bells were often out of reach.",
  actions: [
    "Scheduled toilet rounds at 00:00, 02:00 and 04:00 for patients over 75.",
    "Bed-height and call-bell check added to the 22:00 safety round.",
    "Pump alarm volume raised on Wards B and C during the 22:00 medicine round.",
  ],
  basedOn: "24 incident reports · 112 handovers",
  shareWith: ["AD", "RF", "EA", "KO"] as NurseId[],
}

/* ---------- Ask SafeShift ---------- */

export const commandAnswer = {
  question: "Who should the day team watch first?",
  answer: "**Start with Bed 07 (M.A.).** She had an unwitnessed fall at 02:10 and is on blood thinners, so she needs neuro obs every hour until 08:00. Next, **Bed 12 (K.O.)**: NEWS2 went from 3 to 6 overnight.",
  sources: ["Note · Esi A. 02:14", "SAFE-142", "Note · Richard F. 01:20"],
}

export const askSuggestions = [
  "Why is Ward B getting falls alerts?",
  "What's overdue before 07:00?",
]

export const chatThread: ChatMessage[] = [
  { from: "me", text: "Anything I've missed before handover?" },
  { from: "agent", text: "Two things: **Bed 01's turn is 12 minutes overdue**, and the late insulin note for **Bed 15** hasn't been reported yet. Want me to open the report?" },
  { from: "me", text: "Yes please" },
  { from: "agent", text: "Done. I've filled in 7 of 9 fields from Kwame's note. It's waiting for you to check." },
  { from: "me", text: "Is Bed 12 getting worse?" },
]

export const chatChips = ["Summarise Bed 12", "What's the falls alert?", "Draft note"]
