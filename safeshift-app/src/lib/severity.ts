import { CircleAlert, CircleCheck, Eye, OctagonAlert, TriangleAlert, type LucideIcon } from "lucide-react"
import type { Severity } from "@/data/types"

/** Severity is never colour-only: every use shows the colour, a word and an icon. */
export const SEVERITY: Record<Severity | "watching", { label: string; icon: LucideIcon; color: string; soft: string; badge: "critical" | "high" | "medium" | "low" }> = {
  critical: { label: "Critical", icon: OctagonAlert, color: "var(--sev-critical)", soft: "var(--sev-critical-soft)", badge: "critical" },
  high: { label: "High", icon: TriangleAlert, color: "var(--sev-high)", soft: "var(--sev-high-soft)", badge: "high" },
  medium: { label: "Medium", icon: CircleAlert, color: "var(--sev-medium)", soft: "var(--sev-medium-soft)", badge: "medium" },
  low: { label: "Low", icon: CircleCheck, color: "var(--sev-low)", soft: "var(--sev-low-soft)", badge: "low" },
  watching: { label: "Watching", icon: Eye, color: "var(--sev-medium)", soft: "var(--sev-medium-soft)", badge: "medium" },
}
