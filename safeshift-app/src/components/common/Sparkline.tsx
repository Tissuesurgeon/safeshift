import { useId } from "react"
import { Area, AreaChart, YAxis } from "recharts"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"

/** Small trend line for KPI cards — a shadcn Chart (Recharts) with a soft gradient fill. */
export function Sparkline({ data, color }: { data: readonly number[]; color: string }) {
  const id = useId().replace(/:/g, "")
  const config = { v: { label: "Trend", color } } satisfies ChartConfig
  const rows = data.map((v, i) => ({ i, v }))
  return (
    <ChartContainer config={config} className="aspect-auto h-9 w-24" initialDimension={{ width: 96, height: 36 }}>
      <AreaChart data={rows} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
        <defs>
          <linearGradient id={`sp-${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--color-v)" stopOpacity={0.35} />
            <stop offset="1" stopColor="var(--color-v)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Area
          dataKey="v"
          type="linear"
          stroke="var(--color-v)"
          strokeWidth={2}
          fill={`url(#sp-${id})`}
          isAnimationActive={false}
          dot={(p: { cx?: number; cy?: number; index?: number }) =>
            p.index === rows.length - 1 ? <circle key="end" cx={p.cx} cy={p.cy} r={3} fill="var(--color-v)" /> : <g key={p.index} />
          }
        />
      </AreaChart>
    </ChartContainer>
  )
}
