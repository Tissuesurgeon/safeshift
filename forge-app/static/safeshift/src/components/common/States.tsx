import { RotateCw, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { errorHint, errorText } from "@/api/hooks"
import { cn } from "@/lib/utils"

/** Shimmer skeleton block using the Pulse shimmer effect. */
export function Skeleton({ className, style, h = 14 }: { className?: string; style?: React.CSSProperties; h?: number }) {
  // .ss-shimmer is unlayered CSS (beats Tailwind utilities), so size it inline.
  return <span aria-hidden className={cn("ss-shimmer block", className)} style={{ margin: 0, height: h, ...style }} />
}

export function SkeletonCard({ className, lines = 4, height }: { className?: string; lines?: number; height?: number }) {
  return (
    <Card className={cn("gap-3 p-6", className)} style={height ? { minHeight: height } : undefined} aria-busy="true" aria-label="Loading">
      <Skeleton h={16} style={{ width: "33%" }} />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} style={{ width: `${92 - i * 11}%` }} />
      ))}
    </Card>
  )
}

export function ErrorCard({ error, onRetry, className, title = "Couldn't load this" }: { error: unknown; onRetry?: () => void; className?: string; title?: string }) {
  const hint = errorHint(error)
  return (
    <Card className={cn("gap-3 border-crit/30 p-6", className)} role="alert">
      <div className="flex items-center gap-2 font-semibold">
        <TriangleAlert className="size-4 text-crit" /> {title}
      </div>
      <p className="text-[13.5px] text-text-2">
        {errorText(error)}
        {hint && <span className="text-muted-foreground"> {hint}</span>}
      </p>
      {onRetry && (
        <Button variant="soft" size="sm" className="w-fit" onClick={onRetry}>
          <RotateCw /> Retry
        </Button>
      )}
    </Card>
  )
}

export function EmptyState({ icon, title, body, className, action }: { icon?: React.ReactNode; title: string; body?: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-s2/50 px-6 py-10 text-center", className)}>
      {icon && <span className="mb-1 grid size-10 place-items-center rounded-xl bg-s3 text-text-2 [&_svg]:size-5">{icon}</span>}
      <b className="text-[15px] font-semibold tracking-[-0.02em]">{title}</b>
      {body && <p className="max-w-[44ch] text-[13px] text-muted-foreground">{body}</p>}
      {action}
    </div>
  )
}
