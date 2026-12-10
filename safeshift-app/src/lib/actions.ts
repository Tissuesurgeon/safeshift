/** User actions that combine a state change with feedback (Sonner toasts). */
import { toast } from "sonner"
import { notes } from "@/data/sample"
import { flow } from "@/store/flow"

export const incidentKey = (noteId: number) => `SAFE-${141 + noteId}`

export function sendReport(noteId: number) {
  const n = notes.find((x) => x.id === noteId)
  flow.report(noteId)
  toast.success(`Incident ${incidentKey(noteId)} sent`, {
    description: n?.flag?.kind === "med"
      ? "Jira Service Management · linked to the late insulin pattern"
      : "Jira Service Management · linked to the falls pattern",
    action: { label: "View", onClick: () => {} },
  })
}

export function dismissFlag(noteId: number) {
  flow.dismiss(noteId)
  toast("Marked as not an incident", {
    description: "The agent will learn from this",
    action: { label: "Undo", onClick: () => flow.undoDismiss(noteId) },
  })
}

export function publishHandover() {
  flow.go("published")
  setTimeout(() => toast.success("Handover published", { description: "Ward B · Day team notified", action: { label: "Open", onClick: () => {} } }), 300)
}

export function acknowledgeHandover() {
  flow.acknowledge()
  toast.success("Handover acknowledged", { description: "Logged on the Confluence page" })
}

export function approvePattern(id: string) {
  flow.approvePattern(id)
  toast.success("Pattern added to handovers", { description: "Wards B and C will see it from 19:00" })
}

export function dismissPattern(id: string) {
  flow.dismissPattern(id)
  toast("Pattern dismissed", { description: "The agent will keep watching quietly", action: { label: "Undo", onClick: () => flow.undoDismissPattern(id) } })
}

export function flagsLeft(reported: number[], dismissed: number[]) {
  return notes.filter((n) => n.flag && !reported.includes(n.id) && !dismissed.includes(n.id)).length
}
