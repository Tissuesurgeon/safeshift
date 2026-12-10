import { Badge } from "@/components/ui/badge"
import type { Severity } from "@/data/types"
import { SEVERITY } from "@/lib/severity"

/** Severity pill: colour + word + icon, always. */
export function SevBadge({ level, label, className }: { level: Severity | "watching"; label?: string; className?: string }) {
  const s = SEVERITY[level]
  const Icon = s.icon
  return (
    <Badge variant={s.badge} className={className}>
      <Icon strokeWidth={2.6} />
      {label ?? s.label}
    </Badge>
  )
}
