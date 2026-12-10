/** User actions that combine a state change with feedback (Sonner toasts). */
import { toast } from "sonner"
import { flow } from "@/store/flow"


export function approvePattern(id: string) {
  flow.approvePattern(id)
  toast.success("Pattern added to handovers", { description: "Wards B and C will see it from 19:00" })
}

export function dismissPattern(id: string) {
  flow.dismissPattern(id)
  toast("Pattern dismissed", { description: "The agent will keep watching quietly", action: { label: "Undo", onClick: () => flow.undoDismissPattern(id) } })
}
