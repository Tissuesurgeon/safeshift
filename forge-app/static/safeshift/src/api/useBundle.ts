import { useFlow } from "@/store/flow"
import { useShiftBundle } from "./hooks"

/** The current ward's shift bundle (one query shared by every card; TanStack dedupes). */
export function useBundle() {
  const ward = useFlow((s) => s.ward)
  const q = useShiftBundle(ward)
  return { ...q, ward }
}
