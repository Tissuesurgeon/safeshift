import { cn } from "@/lib/utils"

/** The SafeShift agent orb. Anything with this mark was done by the AI agent. */
export function Orb({ size = 36, fast, flat, className }: { size?: number; fast?: boolean; flat?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("ss-orb inline-block", fast && "fast", flat && "flat", className)}
      style={{ width: size, height: size }}
    />
  )
}

export function MiniOrb({ size = 18 }: { size?: number }) {
  return <span aria-hidden className="ss-mini-orb inline-block" style={{ width: size, height: size }} />
}
