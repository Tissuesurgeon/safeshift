/**
 * Standalone mode (outside Jira): an in-memory stand-in for every resolver, built from the sample data.
 * Shapes match the real DTOs exactly so screens behave the same. SAMPLE DATA ONLY — beds + initials.
 */
import * as S from "@/data/sample"
import type {
  AppConfig, Job, Pattern, KpiDTO, NoteDTO, PatientDTO, Result, SafetyAlertDTO, ShiftBundle, TaskDTO,
} from "@/shared/types"

type Handler = (p: Record<string, unknown>) => unknown | Promise<unknown>

const delay = (ms = 220) => new Promise((r) => setTimeout(r, ms))
const ok = <T,>(data: T): Result<T> => ({ ok: true, data })
const fail = (code: string, message: string, hint?: string): Result<never> => ({ ok: false, error: { code, message, hint } })

/* ---------------- state ---------------- */

let keySeq = 100
const nextKey = () => `WARD-${++keySeq}`

export const mockState = {
  configured: true,
  seeded: true,
  patients: S.patients.map((p, i): PatientDTO => ({ key: `WARD-${i + 1}`, ...p })),
  notes: S.notes.map((n): NoteDTO => ({
    key: `WARD-${10 + n.id}`,
    time: n.time,
    by: n.by,
    bed: n.bed,
    initials: n.initials,
    text: n.text,
    ...(n.flag ? { flag: { kind: n.flag.kind, label: n.flag.label, type: n.flag.type, confidence: n.flag.confidence, status: "open" as const, source: "rules" as const } } : {}),
  })),
  tasks: [
    ...S.tasks.map((t, i): TaskDTO => ({ key: `WARD-${30 + i}`, time: t.time, what: t.what, bed: t.bed, who: t.who, state: t.state, done: false })),
    ...[
      ["02:00", "Neuro obs", "07", "EA"],
      ["04:00", "Turn + skin check", "01", "AM"],
      ["04:15", "Blood glucose recheck", "15", "KO"],
    ].map(([time, what, bed, who], i): TaskDTO => ({ key: `WARD-${40 + i}`, time, what, bed, who, state: "done", done: true })),
  ],
  jobs: new Map<string, { job: Job; started: number; kind: string }>(),
}

const config: AppConfig = {
  projectKey: "WARD",
  projectId: "10000",
  taskTypeId: "10001",
  wards: S.wards,
  defaultWard: "Ward B",
  confluence: { spaceId: "1", spaceKey: "WARD" },
  incidentMode: "jsm",
  jsm: { serviceDeskId: "1", requestTypeId: "1", projectKey: "SUP" },
  safetyLeads: ["me"],
  clock: { mode: "demo", now: "06:18", handoverAt: "07:00", shiftDate: "2026-11-13", anchor: "2026-11-14T06:18:00Z" },
  timezone: "UTC",
  staff: Object.values(S.nurses).map((n) => ({ id: n.id, name: n.name, role: n.role, hue: n.hue })),
  seededAt: "2026-11-14T06:00:00Z",
}

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number)
  return ((h * 60 + m - 19 * 60 + 1440) % 1440)
}

function header(ward: string) {
  const notes = mockState.notes
  const tasks = mockState.tasks
  const reviewed = notes.filter((n) => !n.flag || n.flag.status !== "open").length
  const done = tasks.filter((t) => t.done).length
  const w = S.wards.find((x) => x.name === ward) ?? S.wards[1]
  return {
    ward: w.name,
    wardType: w.type,
    shift: "Night shift" as const,
    shiftDate: "2026-11-13",
    dates: S.shift.dates,
    now: S.shift.now,
    handoverAt: S.shift.handoverAt,
    minutesLeft: S.shift.minutesLeft,
    totalPatients: mockState.patients.length,
    watchCount: mockState.patients.filter((p) => p.risk === "critical" || p.risk === "high").length,
    notesTotal: notes.length,
    notesReviewed: reviewed,
    tasksDone: done,
    tasksTotal: tasks.length,
    readinessPct: Math.round((100 * (reviewed + done)) / Math.max(1, notes.length + tasks.length)),
    flagsLeft: notes.filter((n) => n.flag?.status === "open").length,
    demo: true,
  }
}

function kpis(): KpiDTO[] {
  const open = mockState.notes.filter((n) => n.flag?.status === "open").length
  const overdue = mockState.tasks.filter((t) => t.state === "overdue").length
  return [
    { ...S.overviewKpis[0], value: mockState.patients.length, delta: `${mockState.notes.length} notes this shift`, trend: [...S.overviewKpis[0].trend] },
    { ...S.overviewKpis[1], trend: [...S.overviewKpis[1].trend] },
    { id: "flags", icon: "shield-alert", label: "Possible incidents", value: open, delta: open ? `${3 - open} of 3 checked` : "All checked", tone: open ? "bad" : "good", trend: [0, 0, 1, 2, 3, 3], color: "var(--brand-2)" },
    { ...S.overviewKpis[2], label: "Open tasks", value: mockState.tasks.filter((t) => !t.done).length, delta: overdue ? `${overdue} overdue` : "None overdue", trend: [...S.overviewKpis[2].trend] },
  ] as KpiDTO[]
}

export const mockAlert: SafetyAlertDTO = {
  id: "fall:ward-b:night",
  title: "Night-shift falls on Ward B",
  headline: S.liveAlert.headline,
  rest: S.liveAlert.rest,
  body: "Night staff: toilet rounds at 00:00, 02:00 and 04:00 for patients over 75. Beds at lowest height, call bell in reach.",
  days: S.liveAlert.days,
  from: S.liveAlert.from,
  to: S.liveAlert.to,
  stats: S.liveAlert.stats,
  actions: S.liveAlert.actions.map((a) => a.text),
  approvedBy: "Ama D.",
  approvedOn: "9 Nov",
}

function bundle(ward = "Ward B"): ShiftBundle {
  const isB = ward === "Ward B"
  const h = header(ward)
  return {
    header: isB ? h : { ...h, totalPatients: 0, watchCount: 0, notesTotal: 0, notesReviewed: 0, tasksDone: 0, tasksTotal: 0, readinessPct: 100, flagsLeft: 0 },
    patients: isB ? [...mockState.patients].sort((a, b) => b.score - a.score) : [],
    notes: isB ? [...mockState.notes].sort((a, b) => toMin(a.time) - toMin(b.time)) : [],
    tasks: isB ? [...mockState.tasks].sort((a, b) => toMin(a.time) - toMin(b.time)) : [],
    kpis: kpis(),
    me: { accountId: "me", name: S.me.name, first: S.me.first, initials: S.me.id, isSafetyLead: true },
    staff: Object.fromEntries(Object.values(S.nurses).map((n) => [n.id, { id: n.id, name: n.name, role: n.role, hue: n.hue }])),
    wards: S.wards,
    summary: { text: "", source: "rules" },
    alerts: isB ? [mockAlert] : [],
    sample: true,
    detection: "rules",
    incidentMode: "jsm",
  }
}

/* ---------------- fake jobs ---------------- */

function fakeJob(kind: string, steps: string[]): { jobId: string } {
  const id = `${kind}-${Date.now().toString(36)}-mock`
  const now = new Date().toISOString()
  mockState.jobs.set(id, {
    kind,
    started: Date.now(),
    job: { id, type: kind as Job["type"], status: "running", progress: 0, steps: steps.map((label) => ({ label, state: "pending" })), createdAt: now, updatedAt: now },
  })
  return { jobId: id }
}

export const extraHandlers: Record<string, Handler> = {}

/** Durations for fake jobs (ms). */
const JOB_MS: Record<string, number> = { seed: 4000, unseed: 2500, handover: 6500, patternScan: 1500 }

export function jobResult(kind: string, progress: number): unknown {
  return resultBuilders[kind]?.(progress)
}
export const resultBuilders: Record<string, (progress: number) => unknown> = {
  seed: () => ({ counts: { patients: 8, notes: 16, tasks: 11, incidents: 77, flagged: 3 } }),
  unseed: () => ({ deleted: 112 }),
}

const handlers: Record<string, Handler> = {
  ping: () => ({ ok: true }),
  "setup.status": () => ({
    configured: mockState.configured,
    isAdmin: true,
    products: { jira: true, confluence: true, jsm: true },
    config: mockState.configured ? { ...config, seededAt: mockState.seeded ? config.seededAt : undefined } : null,
    me: { accountId: "me", name: "Richard F.", timeZone: "UTC" },
    isSafetyLead: true,
  }),
  "setup.options": () => ({
    projects: [{ id: "10000", key: "WARD", name: "SafeShift Ward", type: "software" }],
    allProjects: [],
    confluence: { connected: true, spaces: [{ id: "1", key: "WARD", name: "Ward handovers" }] },
    jsm: { connected: true, desks: [{ id: "1", projectId: "10002", projectKey: "SUP", projectName: "Patient Safety" }] },
  }),
  "setup.requestTypes": () => [{ id: "1", name: "Report an incident", usable: true }, { id: "2", name: "Get IT help", usable: false, reason: "it needs extra fields (Urgency)" }],
  "setup.save": () => {
    mockState.configured = true
    return config
  },
  "setup.safetyLead": () => config,
  "setup.seed": () => {
    mockState.seeded = true
    return fakeJob("seed", ["Preparing the sample ward", "Adding 8 patients", "Writing 16 night notes", "Adding 11 tasks", "Adding 16 weeks of incident history", "Checking notes for possible incidents"])
  },
  "setup.unseed": () => {
    mockState.seeded = false
    return fakeJob("unseed", ["Finding sample issues", "Deleting sample issues", "Clearing SafeShift app data"])
  },
  "jobs.get": (p) => {
    const rec = mockState.jobs.get(String(p.id))
    if (!rec) return fail("NOT_FOUND", "Job not found.")
    const dur = JOB_MS[rec.kind] ?? 3000
    const progress = Math.min(1, (Date.now() - rec.started) / dur)
    const n = rec.job.steps.length
    const active = Math.min(n - 1, Math.floor(progress * n))
    const job: Job = {
      ...rec.job,
      status: progress >= 1 ? "done" : "running",
      progress,
      steps: rec.job.steps.map((s, i) => ({ ...s, state: progress >= 1 || i < active ? "done" : i === active ? "active" : "pending" })),
      result: jobResult(rec.kind, progress),
      updatedAt: new Date().toISOString(),
    }
    return job
  },
  "ward.bundle": (p) => bundle(typeof p.ward === "string" ? p.ward : "Ward B"),
  "notes.add": (p) => {
    const text = String(p.text ?? "")
    if (/\b(Mr|Mrs|Ms|Miss|Dr)\.? [A-Z][a-z]+|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|DOB/.test(text)) {
      return fail("IDENTIFIER", "SafeShift uses bed + initials only.", "Remove names, dates of birth and hospital numbers, then try again.")
    }
    const n: NoteDTO = { key: nextKey(), time: String(p.time ?? "06:18"), by: "RF", bed: String(p.bed), initials: String(p.initials), text }
    if (/on the floor|\bfell\b/i.test(text)) {
      const m = /[^.]*?(on the floor|\bfell\b)[^.]*/i.exec(text)
      const phrase = m ? m[0].trim() : ""
      n.text = phrase ? text.replace(phrase, `{${phrase}}`) : text
      n.flag = { kind: "fall", label: "Possible fall", type: "Fall · unwitnessed", confidence: 84, status: "open", source: "rules" }
    }
    mockState.notes.push(n)
    return n
  },
  "notes.update": (p) => {
    const n = mockState.notes.find((x) => x.key === p.key)
    if (!n) return fail("NOT_FOUND", "Note not found.")
    n.text = String(p.text)
    return n
  },
  "tasks.complete": (p) => {
    const t = mockState.tasks.find((x) => x.key === p.key)
    if (t) {
      t.done = true
      t.state = "done"
    }
    return { key: p.key, transitioned: true }
  },
  "tasks.reopen": (p) => {
    const t = mockState.tasks.find((x) => x.key === p.key)
    if (t) {
      t.done = false
      t.state = "due"
    }
    return { key: p.key, transitioned: true }
  },
  "issue.safeshift": () => ({ isSafeShift: true, kind: "note", key: "WARD-11", summary: "02:14 · Bed 07 · EA", bed: "07", initials: "M.A.", ward: "Ward B", shift: "night", time: "02:14", flag: { kind: "fall", label: "Possible fall", type: "Fall · unwitnessed", confidence: 96, status: "open", source: "rules" } }),
}

export async function mockCall(name: string, payload: Record<string, unknown>): Promise<Result<unknown>> {
  await delay()
  const h = extraHandlers[name] ?? handlers[name]
  if (!h) return fail("NOT_FOUND", `No mock for ${name}`)
  const out = await h(payload)
  if (out && typeof out === "object" && "ok" in out && (out as { ok: unknown }).ok === false) return out as Result<unknown>
  return ok(out)
}

export { config as mockConfig }

/* ---------------- step 07: incidents ---------------- */
const PREFILL_BY_KEY = Object.fromEntries(Object.entries(S.incidentPrefill).map(([id, v]) => [`WARD-${10 + Number(id)}`, v]))
let incSeq = 141

Object.assign(extraHandlers, {
  "notes.scan": () => ({ scanned: mockState.notes.length, flagged: mockState.notes.filter((n) => n.flag).length, changed: 0, source: "rules" }),
  "incident.prefill": (p: Record<string, unknown>) => {
    const key = String(p.noteKey)
    const n = mockState.notes.find((x) => x.key === key)
    if (!n) return fail("NOT_FOUND", "Note not found.")
    const pre = PREFILL_BY_KEY[key] ?? { when: `14 Nov · ${n.time}`, where: `Ward B · Bed ${n.bed}`, what: n.text.replace(/[{}]/g, ""), done: [], harm: "low" }
    return {
      noteKey: key,
      type: n.flag?.type ?? "Other",
      incidentType: n.flag?.kind ?? "other",
      when: pre.when,
      where: pre.where,
      what: pre.what,
      done: pre.done,
      harm: pre.harm,
      aiFields: ["type", "patient", "when", "where", "what", "done", "harm"],
      patternWarning: "pattern" in pre ? pre.pattern : undefined,
      source: "llm",
      bed: n.bed,
      initials: n.initials,
      existingKey: n.flag?.incidentKey,
    }
  },
  "incident.create": (p: Record<string, unknown>) => {
    const n = mockState.notes.find((x) => x.key === p.noteKey)
    if (!n?.flag) return fail("NOT_FOUND", "Note not found.")
    if (n.flag.incidentKey) return { key: n.flag.incidentKey, url: "#", mode: "jsm", duplicate: true }
    const key = `SUP-${++incSeq}`
    n.flag = { ...n.flag, status: "reported", incidentKey: key }
    return { key, url: "#", mode: "jsm", duplicate: false }
  },
  "flag.dismiss": (p: Record<string, unknown>) => {
    const n = mockState.notes.find((x) => x.key === p.noteKey)
    if (n?.flag) {
      n.flag = { ...n.flag, status: "dismissed" }
      n.text = n.text.replace(/[{}]/g, "")
    }
    return { key: p.noteKey }
  },
  "flag.restore": (p: Record<string, unknown>) => {
    const n = mockState.notes.find((x) => x.key === p.noteKey)
    const orig = S.notes.find((x) => `WARD-${10 + x.id}` === p.noteKey)
    if (n?.flag) {
      n.flag = { ...n.flag, status: "open" }
      if (orig) n.text = orig.text
    }
    return { key: p.noteKey }
  },
} satisfies Record<string, Handler>)

/* ---------------- step 08: handover ---------------- */
const mockDraft = (sections = S.handoverDoc.sections) => ({
  id: "handover-mock",
  ward: "Ward B",
  shift: "night",
  shiftDate: "2026-11-13",
  title: S.handoverDoc.title,
  subtitle: S.handoverDoc.subtitle,
  meta: S.handoverDoc.meta,
  sections,
  source: "llm",
  createdAt: new Date().toISOString(),
})
resultBuilders.handover = (progress) => {
  const all = S.handoverDoc.sections
  const k = progress >= 1 ? all.length : Math.floor(progress * (all.length + 1))
  return { draft: progress >= 1 ? mockDraft() : { sections: all.slice(0, k) } }
}
const handoverState: { published: null | Record<string, unknown>; read: { who: string; name: string; at: string }[] } = { published: null, read: [] }

Object.assign(extraHandlers, {
  "handover.start": () => fakeJob("handover", ["Reading 16 shift notes", "Checking 11 tasks", "Looking for safety alerts", "Writing patients to watch", "Ready for your review"]),
  "handover.get": () => ({ published: handoverState.published, draft: null }),
  "handover.publish": () => {
    handoverState.published = {
      ward: "Ward B", shiftDate: "2026-11-13", url: "https://example.atlassian.net/wiki", inApp: false, pageId: "1",
      title: "Handover · Ward B · Night · 13→14 Nov 2026", publishedAt: new Date().toISOString(), publishedBy: "me",
      publishedByName: "Richard F.", draft: mockDraft(), version: 1, text: "Ward B handover",
    }
    return handoverState.published
  },
  "handover.ack": () => {
    const rec = { who: "RF", name: "Richard F.", at: new Date().toISOString() }
    if (!handoverState.read.some((r) => r.who === "RF")) handoverState.read.push(rec)
    return rec
  },
  "handover.reads": () => {
    const receipts = [
      { who: "AD", name: "Ama D.", status: "Read 07:02", tone: "ok" },
      { who: "YB", name: "Yaw B.", status: "Read 07:04", tone: "ok" },
      ...handoverState.read.map((r) => ({ who: r.who, name: r.name, status: "Read 07:05", tone: "ok" })),
      { who: "KO", name: "Kwame O.", status: "Not yet", tone: "none" },
    ]
    return { receipts, read: receipts.filter((r) => r.tone === "ok").length, total: receipts.length, mine: handoverState.read.length > 0 }
  },
} satisfies Record<string, Handler>)

/* ---------------- step 09: ask ---------------- */
Object.assign(extraHandlers, {
  ask: (p: Record<string, unknown>) => ({
    question: String(p.question),
    answer: S.commandAnswer.answer,
    sources: [{ key: "WARD-11", title: "Note · 02:14" }, { key: "SUP-142", title: "Incident" }],
    source: "llm",
  }),
} satisfies Record<string, Handler>)

/* ---------------- step 10: patterns ---------------- */
const mockPatterns = S.patterns.map((p, i) => ({
  id: `p${i}:ward-b:night`, type: "fall", wards: ["Ward B"], shift: "night", severity: p.severity, status: p.status, title: p.title, detail: p.detail,
  alertText: "Night staff: offer toileting rounds at 01:00 and 03:00 for falls-risk patients; check bed rails and call bells at handover.",
  count: p.count, c30: p.count + 1, unit: "in 14 days", baseline: 1, bars: p.bars, days: Array(14).fill(0), incidentKeys: [],
  firstSeen: new Date().toISOString(), lastSeen: new Date().toISOString(),
  approvedByName: p.status === "in-handovers" ? "Ama D." : undefined, approvedOn: p.status === "in-handovers" ? new Date(Date.now() - 2 * 86400000).toISOString() : undefined,
  watchingSince: p.status === "watching" ? new Date(Date.now() - 5 * 86400000).toISOString() : undefined,
})) as unknown as Pattern[]
const setPattern = (id: unknown, patch: Partial<Pattern>) => {
  const p = mockPatterns.find((x) => x.id === id)
  if (p) Object.assign(p, { prevStatus: p.status }, patch)
  return p
}
resultBuilders.patternScan = () => ({ candidates: mockPatterns.length, changed: 0 })
Object.assign(extraHandlers, {
  "patterns.list": () => ({ patterns: mockPatterns, isSafetyLead: true }),
  "patterns.approve": (p: Record<string, unknown>) => ({
    pattern: setPattern(p.id, { status: "in-handovers", alertText: String(p.alertText), approvedByName: "Richard F.", approvedOn: new Date().toISOString() }),
    from: "07:00",
  }),
  "patterns.dismiss": (p: Record<string, unknown>) => setPattern(p.id, { status: "dismissed" }),
  "patterns.watch": (p: Record<string, unknown>) => setPattern(p.id, { status: "watching", watchingSince: new Date().toISOString() }),
  "patterns.undo": (p: Record<string, unknown>) => {
    const x = mockPatterns.find((y) => y.id === p.id)
    return setPattern(p.id, { status: x?.prevStatus && x.prevStatus !== x.status ? x.prevStatus : "needs-review" })
  },
  "patterns.scanNow": () => fakeJob("patternScan", ["Reading incidents", "Looking for patterns"]),
} satisfies Record<string, Handler>)

/* ---------------- step 11: lead dashboard ---------------- */
Object.assign(extraHandlers, {
  "lead.dashboard": (p: Record<string, unknown>) => {
    const range = String(p.range ?? "8w")
    const weekly = range === "8w" ? S.weeklyIncidents : range === "30d" ? S.weeklyIncidents.slice(-5) : S.weeklyIncidents.slice(-1)
    return { range, kpis: S.leadKpis, weekly, heat: S.heatGrid, total: 69, computedAt: new Date().toISOString() }
  },
  "lead.learning": () => ({ ...S.learningSummary, source: "llm", generatedAt: new Date().toISOString() }),
  "lead.shareLearning": () => ({ markdown: `# ${S.learningSummary.title}`, url: null }),
  "trends.exportCsv": () => ({ filename: "safeshift-incidents.csv", csv: "key,occurredAt,ward,shift,type,harm,sample\nSUP-1,2026-11-12T01:40:00Z,Ward B,night,fall,low,yes", rows: 1 }),
} satisfies Record<string, Handler>)
