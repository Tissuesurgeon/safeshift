/**
 * Tiny flow store (no library) + hash routing.
 * No server needed: the current screen lives in location.hash, so it works inside a
 * Forge Custom UI iframe (swap to @forge/bridge `view.createHistory()` later if wanted).
 *
 * Deep links used for demos / screenshots:
 *   #overview  #notes  #handover  #published  #lead
 *   ?sheet=WARD-3   open the incident sheet for note WARD-3
 *   ?cmd=1|empty    open the Ask SafeShift command bar (with / without the sample answer)
 *   ?panel=1        open the floating agent chat panel
 *   ?gen=0.36       freeze the handover stream at 36%
 *   ?reported=WARD-1,WARD-2   mark notes as already reported (display only)
 *   ?theme=light    switch theme
 */
import { useSyncExternalStore } from "react"

export type Route = "overview" | "notes" | "handover" | "published" | "lead"
export const NURSE_STEPS: { route: Route; label: string }[] = [
  { route: "overview", label: "Shift overview" },
  { route: "notes", label: "Review notes" },
  { route: "handover", label: "Write handover" },
  { route: "published", label: "Handover sent" },
]
const ROUTES: Route[] = ["overview", "notes", "handover", "published", "lead"]

export interface FlowState {
  route: Route
  reported: string[]
  dismissed: string[]
  sheetNoteId: string | null
  /** selected ward (name) */
  ward: string
  cmdOpen: boolean
  cmdWithAnswer: boolean
  /** question to ask when the bar opens with an answer */
  cmdPrompt: string | null
  /** bumps every time the command bar opens (resets its query) */
  cmdSession: number
  panelOpen: boolean
  /** null = live streaming; 0..1 = frozen at that point */
  genFreeze: number | null
  /** bumps when the user presses "Start again" so the stream restarts */
  genRun: number
  /** the handover job currently shown on the handover screen */
  handoverJobId: string | null
  acknowledged: boolean
  approvedPatterns: string[]
  dismissedPatterns: string[]
  themeRequest: "light" | "dark" | null
  leadRange: LeadRange
}
export type LeadRange = "7d" | "30d" | "8w"

function parseHash(): Partial<FlowState> & { route: Route } {
  const raw = window.location.hash.replace(/^#\/?/, "")
  const [path, query = ""] = raw.split("?")
  const q = new URLSearchParams(query)
  const route = (ROUTES as string[]).includes(path) ? (path as Route) : "overview"
  const out: Partial<FlowState> & { route: Route } = {
    route,
    sheetNoteId: q.get("sheet") ? String(q.get("sheet")) : null,
    cmdOpen: q.has("cmd"),
    cmdWithAnswer: q.has("cmd") && q.get("cmd") !== "empty",
    panelOpen: q.has("panel"),
    genFreeze: q.get("gen") != null ? Math.max(0, Math.min(1, Number(q.get("gen")))) : null,
  }
  const t = q.get("theme")
  if (t === "light" || t === "dark") out.themeRequest = t
  if (q.get("reported")) out.reported = q.get("reported")!.split(",").filter(Boolean)
  return out
}

const WARD_KEY = "safeshift-ward"
function readWard(): string {
  try {
    return localStorage.getItem(WARD_KEY) || ""
  } catch {
    return ""
  }
}

let state: FlowState = {
  ward: readWard(),
  reported: [],
  dismissed: [],
  sheetNoteId: null,
  cmdOpen: false,
  cmdWithAnswer: false,
  cmdPrompt: null,
  cmdSession: 0,
  panelOpen: false,
  genFreeze: null,
  genRun: 0,
  handoverJobId: null,
  acknowledged: false,
  approvedPatterns: [],
  dismissedPatterns: [],
  themeRequest: null,
  leadRange: "8w",
  ...parseHash(),
}

const listeners = new Set<() => void>()
function set(patch: Partial<FlowState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

window.addEventListener("hashchange", () => {
  const h = parseHash()
  set({
    ...h,
    reported: Array.from(new Set([...state.reported, ...(h.reported ?? [])])),
  })
  window.scrollTo({ top: 0 })
})

export function useFlow<T>(selector: (s: FlowState) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => selector(state),
  )
}

export const flow = {
  get: () => state,
  go(route: Route) {
    if (window.location.hash.replace(/^#\/?/, "") === route) {
      set({ sheetNoteId: null, cmdOpen: false })
      return
    }
    window.location.hash = route
  },
  next() {
    const i = NURSE_STEPS.findIndex((s) => s.route === state.route)
    if (i > -1 && i < NURSE_STEPS.length - 1) flow.go(NURSE_STEPS[i + 1].route)
  },
  openSheet: (noteId: string) => set({ sheetNoteId: noteId }),
  closeSheet: () => set({ sheetNoteId: null }),
  report: (noteId: string) => set({ reported: Array.from(new Set([...state.reported, noteId])), sheetNoteId: null }),
  dismiss: (noteId: string) => set({ dismissed: Array.from(new Set([...state.dismissed, noteId])) }),
  undoDismiss: (noteId: string) => set({ dismissed: state.dismissed.filter((d) => d !== noteId) }),
  setWard: (ward: string) => {
    try {
      localStorage.setItem(WARD_KEY, ward)
    } catch {
      /* blocked storage is fine */
    }
    set({ ward })
  },
  setCmd: (open: boolean, withAnswer = false, prompt: string | null = null) =>
    set({ cmdOpen: open, cmdWithAnswer: withAnswer, cmdPrompt: prompt, cmdSession: open && !state.cmdOpen ? state.cmdSession + 1 : state.cmdSession }),
  setPanel: (open: boolean) => set({ panelOpen: open }),
  restartHandover: () => set({ genFreeze: null, genRun: state.genRun + 1, handoverJobId: null }),
  setHandoverJob: (id: string | null) => set({ handoverJobId: id }),
  acknowledge: () => set({ acknowledged: true }),
  approvePattern: (id: string) => set({ approvedPatterns: [...state.approvedPatterns, id] }),
  dismissPattern: (id: string) => set({ dismissedPatterns: [...state.dismissedPatterns, id] }),
  setLeadRange: (r: LeadRange) => set({ leadRange: r }),
  undoDismissPattern: (id: string) => set({ dismissedPatterns: state.dismissedPatterns.filter((p) => p !== id) }),
  clearThemeRequest: () => set({ themeRequest: null }),
}
