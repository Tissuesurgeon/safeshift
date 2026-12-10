import { useFlow } from "@/store/flow"
import { useShiftBundle } from "./hooks"

/** The current ward's shift bundle (one query shared by every card; TanStack dedupes). */
export function useBundle() {
  const ward = useFlow((s) => s.ward)
  const q = useShiftBundle(ward)
  /** `ward` is the query key (may be "" = server default); `wardName` is the resolved ward to show. */
  return { ...q, ward, wardName: q.data?.header.ward ?? (ward || "the ward") }
}
