import { cn } from "@/lib/utils"

export function BedChip({ bed, className }: { bed: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-md bg-s3 px-2 py-0.5 font-mono text-xs font-semibold text-foreground", className)}>
      Bed {bed}
    </span>
  )
}
