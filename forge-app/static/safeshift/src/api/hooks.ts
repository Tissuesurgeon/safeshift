/** TanStack Query hooks over the typed resolver client. Components never call Jira directly. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import type { AppConfig, AskAnswer, LeadDashboard, LeadRange, LearningSummaryDTO, Pattern, HandoverDraft, PublishedHandover, ReadReceipt, IncidentInput, IncidentPrefill, IncidentResult, Job, NoteDTO, ShiftBundle } from "@/shared/types"
import { ApiError, call } from "./client"

export const qk = {
  status: ["setup.status"] as const,
  options: ["setup.options"] as const,
  requestTypes: (id: string) => ["setup.requestTypes", id] as const,
  bundle: (ward: string) => ["ward.bundle", ward] as const,
  job: (id: string) => ["jobs.get", id] as const,
}

export interface SetupStatus {
  configured: boolean
  isAdmin: boolean
  products: { jira: boolean; confluence: boolean; jsm: boolean }
  config: AppConfig | null
  me: { accountId: string; name: string; timeZone?: string } | null
  isSafetyLead: boolean
}

export interface SetupOptions {
  projects: { id: string; key: string; name: string; type?: string }[]
  confluence: { connected: boolean; spaces: { id: string; key: string; name: string }[] }
  jsm: { connected: boolean; desks: { id: string; projectId: string; projectKey: string; projectName: string }[] }
}

export const errorText = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong.")
export const errorHint = (e: unknown) => (e instanceof ApiError ? e.hint : undefined)

export function toastError(e: unknown) {
  toast.error(errorText(e), { description: errorHint(e) })
}

/* ---------------- setup ---------------- */

export const useSetupStatus = () =>
  useQuery({ queryKey: qk.status, queryFn: () => call<SetupStatus>("setup.status"), staleTime: 30_000 })

export const useSetupOptions = (enabled = true) =>
  useQuery({ queryKey: qk.options, queryFn: () => call<SetupOptions>("setup.options"), enabled, staleTime: 60_000 })

export const useRequestTypes = (serviceDeskId?: string) =>
  useQuery({
    queryKey: qk.requestTypes(serviceDeskId ?? ""),
    queryFn: () => call<{ id: string; name: string; usable: boolean; reason?: string }[]>("setup.requestTypes", { serviceDeskId }),
    enabled: !!serviceDeskId,
  })

export function useSaveSetup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => call<AppConfig>("setup.save", input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.status })
      void qc.invalidateQueries({ queryKey: ["ward.bundle"] })
    },
  })
}

export function useSafetyLead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (add: boolean) => call<AppConfig>("setup.safetyLead", { add }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.status }),
    onError: toastError,
  })
}

export function useStartJob(name: "setup.seed" | "setup.unseed" | "handover.start" | "patterns.scanNow") {
  return useMutation({ mutationFn: (payload: Record<string, unknown> = {}) => call<{ jobId: string }>(name, payload), onError: toastError })
}

/** Polls a job until it's done or errored. */
export function useJob<R = unknown>(id: string | null | undefined, intervalMs = 1000) {
  return useQuery({
    queryKey: qk.job(id ?? ""),
    queryFn: () => call<Job<R>>("jobs.get", { id }),
    enabled: !!id,
    refetchInterval: (q) => {
      const s = q.state.data?.status
      return s === "done" || s === "error" ? false : intervalMs
    },
  })
}

/* ---------------- ward ---------------- */

export function useShiftBundle(ward: string, enabled = true) {
  return useQuery({
    queryKey: qk.bundle(ward),
    queryFn: () => call<ShiftBundle>("ward.bundle", { ward }),
    enabled,
    refetchInterval: () => (document.visibilityState === "visible" ? 60_000 : false),
  })
}

function patchBundle(qc: ReturnType<typeof useQueryClient>, ward: string, fn: (b: ShiftBundle) => ShiftBundle) {
  const prev = qc.getQueryData<ShiftBundle>(qk.bundle(ward))
  if (prev) qc.setQueryData(qk.bundle(ward), fn(prev))
  return prev
}

export function recompute(b: ShiftBundle): ShiftBundle {
  const reviewed = b.notes.filter((n) => !n.flag || n.flag.status !== "open").length
  const done = b.tasks.filter((t) => t.done).length
  const total = b.notes.length + b.tasks.length
  return {
    ...b,
    header: {
      ...b.header,
      notesTotal: b.notes.length,
      notesReviewed: reviewed,
      tasksDone: done,
      tasksTotal: b.tasks.length,
      flagsLeft: b.notes.filter((n) => n.flag?.status === "open").length,
      readinessPct: total ? Math.round((100 * (reviewed + done)) / total) : 100,
    },
  }
}

export function useAddNote(ward: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { bed: string; initials: string; text: string; time?: string }) => call<NoteDTO>("notes.add", { ward, ...input }),
    onSuccess: (note) => {
      patchBundle(qc, ward, (b) => recompute({ ...b, notes: [...b.notes, note] }))
      void qc.invalidateQueries({ queryKey: qk.bundle(ward) })
    },
  })
}

export function useCompleteTask(ward: string) {
  const qc = useQueryClient()
  const set = (key: string, done: boolean) =>
    patchBundle(qc, ward, (b) =>
      recompute({ ...b, tasks: b.tasks.map((t) => (t.key === key ? { ...t, done, state: done ? "done" : "due" } : t)) }),
    )
  const reopen = useMutation({
    mutationFn: (key: string) => call("tasks.reopen", { key }),
    onMutate: (key) => ({ prev: set(key, false) }),
    onError: (e, _k, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.bundle(ward), ctx.prev)
      toastError(e)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.bundle(ward) }),
  })
  const complete = useMutation({
    mutationFn: (key: string) => call<{ key: string; transitioned: boolean }>("tasks.complete", { key }),
    onMutate: (key) => ({ prev: set(key, true) }),
    onSuccess: (r) =>
      toast.success("Task done", {
        description: r.transitioned ? `${r.key} moved to Done in Jira` : `${r.key} marked done`,
        action: { label: "Undo", onClick: () => reopen.mutate(r.key) },
      }),
    onError: (e, _k, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.bundle(ward), ctx.prev)
      toastError(e)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.bundle(ward) }),
  })
  return complete
}

export interface IssueInfo {
  isSafeShift: boolean
  kind?: string
  key?: string
  summary?: string
  bed?: string
  initials?: string
  ward?: string
  shift?: string
  time?: string
  risk?: string
  flag?: NoteDTO["flag"]
  incident?: { type: string; harm: string; label?: string; occurredAt?: string }
}

export const useIssueInfo = (key?: string) =>
  useQuery({ queryKey: ["issue.safeshift", key], queryFn: () => call<IssueInfo>("issue.safeshift", { key }), enabled: !!key })

/* ---------------- flags & detection ---------------- */

function setFlagStatus(b: ShiftBundle, key: string, status: "open" | "dismissed" | "reported", incidentKey?: string): ShiftBundle {
  return recompute({
    ...b,
    notes: b.notes.map((n) =>
      n.key === key && n.flag
        ? { ...n, text: status === "dismissed" ? n.text.replace(/[{}]/g, "") : n.text, flag: { ...n.flag, status, ...(incidentKey ? { incidentKey } : {}) } }
        : n,
    ),
  })
}

export function useDismissFlag(ward: string) {
  const qc = useQueryClient()
  const restore = useMutation({
    mutationFn: (key: string) => call("flag.restore", { noteKey: key }),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.bundle(ward) }),
    onError: toastError,
  })
  const m = useMutation({
    mutationFn: (key: string) => call("flag.dismiss", { noteKey: key }),
    onMutate: (key) => ({ prev: patchBundle(qc, ward, (b) => setFlagStatus(b, key, "dismissed")) }),
    onSuccess: (_r, key) =>
      toast("Marked as not an incident", {
        description: "Feedback saved for the safety lead",
        action: { label: "Undo", onClick: () => restore.mutate(key) },
      }),
    onError: (e, _k, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.bundle(ward), ctx.prev)
      toastError(e)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.bundle(ward) }),
  })
  return {
    ...m,
    restore: (key: string) => {
      patchBundle(qc, ward, (b) => setFlagStatus(b, key, "open"))
      restore.mutate(key)
    },
  }
}

export function useScanNotes(ward: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => call<{ scanned: number; flagged: number; source: "llm" | "rules" }>("notes.scan", { ward }),
    onSuccess: (r) => {
      toast.success(`Checked ${r.scanned} notes`, {
        description: `${r.flagged} possible ${r.flagged === 1 ? "incident" : "incidents"} · ${r.source === "llm" ? "SafeShift agent" : "SafeShift rules (AI unavailable)"}`,
      })
      void qc.invalidateQueries({ queryKey: qk.bundle(ward) })
    },
    onError: toastError,
  })
}

export { setFlagStatus, patchBundle }

/* ---------------- incidents ---------------- */


export const useIncidentPrefill = (noteKey: string | null) =>
  useQuery({
    queryKey: ["incident.prefill", noteKey],
    queryFn: () => call<IncidentPrefill>("incident.prefill", { noteKey }),
    enabled: !!noteKey,
    staleTime: 5 * 60_000,
  })

export function useCreateIncident(ward: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: IncidentInput) => call<IncidentResult>("incident.create", input as unknown as Record<string, unknown>),
    onSuccess: (r, input) => {
      patchBundle(qc, ward, (b) => setFlagStatus(b, input.noteKey, "reported", r.key))
      void qc.invalidateQueries({ queryKey: qk.bundle(ward) })
      void qc.invalidateQueries({ queryKey: ["patterns.list"] })
      void qc.invalidateQueries({ queryKey: ["lead.dashboard"] })
    },
  })
}

/* ---------------- handover ---------------- */


export type PublishedDTO = PublishedHandover & { text: string }

export const useHandover = (ward: string) =>
  useQuery({
    queryKey: ["handover.get", ward],
    queryFn: () => call<{ published: PublishedDTO | null; draft: HandoverDraft | null }>("handover.get", { ward }),
  })

export function usePublishHandover(ward: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (jobId: string | null) => call<PublishedDTO>("handover.publish", { jobId, ward }),
    onSuccess: (r) => {
      qc.setQueryData(["handover.get", ward], (old: { draft: HandoverDraft | null } | undefined) => ({ draft: old?.draft ?? r.draft, published: r }))
      void qc.invalidateQueries({ queryKey: ["handover.reads", ward] })
    },
    onError: toastError,
  })
}

export const useReads = (ward: string, enabled = true) =>
  useQuery({
    queryKey: ["handover.reads", ward],
    queryFn: () => call<{ receipts: ReadReceipt[]; read: number; total: number; mine: boolean }>("handover.reads", { ward }),
    enabled,
    refetchInterval: 30_000,
  })

export function useAckHandover(ward: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => call<{ at: string; name: string }>("handover.ack", { ward }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["handover.reads", ward] }),
    onError: toastError,
  })
}

/* ---------------- ask ---------------- */

export const useAsk = (ward: string) =>
  useMutation({ mutationFn: (question: string) => call<AskAnswer>("ask", { question, ward }) })

/* ---------------- patterns ---------------- */

export const usePatterns = () =>
  useQuery({
    queryKey: ["patterns.list"],
    queryFn: () => call<{ patterns: Pattern[]; isSafetyLead: boolean }>("patterns.list", {}),
    refetchInterval: 30_000,
  })

function invalidatePatterns(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: ["patterns.list"] })
  void qc.invalidateQueries({ queryKey: ["ward.bundle"] })
  void qc.invalidateQueries({ queryKey: ["lead.dashboard"] })
}

export function useApprovePattern() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (p: { id: string; alertText: string; wards: string[]; days: 7 | 14 }) =>
      call<{ pattern: Pattern; from: string }>("patterns.approve", p as unknown as Record<string, unknown>),
    onSuccess: () => invalidatePatterns(qc),
    onError: toastError,
  })
}

export function usePatternAction(kind: "dismiss" | "watch" | "undo") {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => call<Pattern>(`patterns.${kind}`, { id }),
    onSuccess: () => invalidatePatterns(qc),
    onError: toastError,
  })
}

/* ---------------- safety lead dashboard ---------------- */

export const useLeadDashboard = (range: LeadRange) =>
  useQuery({ queryKey: ["lead.dashboard", range], queryFn: () => call<LeadDashboard>("lead.dashboard", { range }), staleTime: 60_000 })

export const useLearning = () =>
  useQuery({ queryKey: ["lead.learning"], queryFn: () => call<LearningSummaryDTO>("lead.learning", {}), staleTime: 10 * 60_000 })

export function useRegenerateLearning() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => call<LearningSummaryDTO>("lead.learning", { regenerate: true }),
    onSuccess: (d) => qc.setQueryData(["lead.learning"], d),
    onError: toastError,
  })
}

export const useShareLearning = () =>
  useMutation({ mutationFn: () => call<{ markdown: string; url: string | null }>("lead.shareLearning", {}), onError: toastError })

export const useExportCsv = () =>
  useMutation({ mutationFn: (range: LeadRange) => call<{ filename: string; csv: string; rows: number }>("trends.exportCsv", { range }), onError: toastError })
