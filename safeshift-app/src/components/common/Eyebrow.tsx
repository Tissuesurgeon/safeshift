import { cn } from "@/lib/utils"

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("font-mono text-[11px] font-medium tracking-[0.06em] text-muted-foreground uppercase", className)}>{children}</span>
}
