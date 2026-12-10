import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { CountUp } from "./CountUp"
import { Icon, type IconName } from "./Icon"
import { Sparkline } from "./Sparkline"

export interface Kpi {
  id: string
  icon: string
  label: string
  value: number
  delta: string
  tone: "bad" | "good" | "flat"
  trend: readonly number[]
  color: string
}

export function KpiCard({ kpi, index = 0 }: { kpi: Kpi; index?: number }) {
  return (
    <Card className="ss-lift ss-fade-up gap-2 p-5 hover:border-line-strong" style={{ animationDelay: `${index * 50}ms` }}>
      <div className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground">
        <span className="grid size-7 place-items-center rounded-lg bg-s3 text-text-2">
          <Icon name={kpi.icon as IconName} className="size-[15px]" />
        </span>
        {kpi.label}
      </div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-4xl leading-none font-semibold tracking-[-0.05em] tabular-nums">
            <CountUp to={kpi.value} />
          </div>
          <div className={cn("mt-2 font-mono text-xs", kpi.tone === "bad" && "text-crit", kpi.tone === "good" && "text-brand", kpi.tone === "flat" && "text-muted-foreground")}>
            {kpi.delta}
          </div>
        </div>
        <Sparkline data={kpi.trend} color={kpi.color} />
      </div>
    </Card>
  )
}
