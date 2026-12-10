import { Card } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { heatGrid } from "@/data/sample"
import { cn } from "@/lib/utils"

function cellBg(v: number) {
  if (v === 0) return "var(--surface-2)"
  if (v <= 1) return "color-mix(in srgb, var(--sev-low) 22%, transparent)"
  if (v <= 2) return "color-mix(in srgb, var(--sev-medium) 34%, transparent)"
  if (v <= 3) return "color-mix(in srgb, var(--sev-high) 62%, transparent)"
  if (v <= 4) return "color-mix(in srgb, var(--sev-critical) 78%, transparent)"
  return "var(--sev-critical)"
}

/** Ward × time-of-day heat grid (last 30 days). Numbers are always printed, not colour-only. */
export function HeatGrid() {
  const { rows, cols, values } = heatGrid
  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center gap-3 px-6 pt-5">
        <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Where and when</h3>
        <span className="text-[13px] text-muted-foreground">Last 30 days</span>
      </div>
      <div className="grid grid-cols-[76px_repeat(6,1fr)] items-center gap-1.5 px-6 pt-5 pb-6">
        <span />
        {cols.map((c) => <span key={c} className="text-center font-mono text-[10.5px] text-muted-foreground">{c}</span>)}
        {rows.map((r, ri) => (
          <div key={r} className="contents">
            <span className="text-[12.5px] font-medium text-text-2">{r}</span>
            {values[ri].map((v, ci) => (
              <Tooltip key={ci}>
                <TooltipTrigger asChild>
                  <span
                    className={cn("grid aspect-[1.5] place-items-center rounded-lg border font-mono text-xs font-semibold transition-transform hover:z-10 hover:scale-110", v >= 4 && "ss-heat-hot")}
                    style={{ background: cellBg(v), color: v >= 3 ? "#fff" : "var(--text-2)" }}
                  >
                    {v || ""}
                  </span>
                </TooltipTrigger>
                <TooltipContent>{r} · {cols[ci]} · {v} incident{v === 1 ? "" : "s"}</TooltipContent>
              </Tooltip>
            ))}
          </div>
        ))}
        <div className="col-start-2 col-end-[-1] mt-2 flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
          <span>0</span><span className="ss-heat-scale h-1.5 flex-1 rounded-full" /><span>6+</span>
        </div>
      </div>
    </Card>
  )
}
