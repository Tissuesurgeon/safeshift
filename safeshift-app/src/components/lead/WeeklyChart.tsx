import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { Card } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { weeklyIncidents } from "@/data/sample"
import { useFlow } from "@/store/flow"

const config = {
  falls: { label: "Falls", color: "var(--sev-critical)" },
  medication: { label: "Medication", color: "var(--sev-high)" },
  nearMiss: { label: "Near misses", color: "var(--brand-2)" },
  pressure: { label: "Pressure", color: "var(--sev-low)" },
} satisfies ChartConfig

/** Stacked weekly incidents — shadcn Chart (Recharts). */
export function WeeklyChart() {
  const range = useFlow((s) => s.leadRange)
  const data = range === "8w" ? weeklyIncidents : range === "30d" ? weeklyIncidents.slice(-4) : weeklyIncidents.slice(-1)
  const keys = Object.keys(config) as (keyof typeof config)[]
  return (
    <Card id="lead-trends" className="gap-0 py-0">
      <div className="flex items-center gap-3 px-6 pt-5">
        <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Incidents by week</h3>
        <div className="ml-auto flex gap-4 text-[12.5px] text-text-2">
          {keys.map((k) => (
            <span key={k} className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-[3px]" style={{ background: config[k].color }} />
              {config[k].label}
            </span>
          ))}
        </div>
      </div>
      <ChartContainer config={config} className="aspect-auto h-[300px] w-full px-4 pt-4 pb-5 font-mono" initialDimension={{ width: 760, height: 280 }}>
        <BarChart data={data} margin={{ left: -16, right: 8, top: 8 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={10} fontSize={11} />
          <YAxis tickLine={false} axisLine={false} fontSize={11} allowDecimals={false} tickCount={5} />
          <ChartTooltip cursor={{ fill: "var(--surface-2)" }} content={<ChartTooltipContent className="font-sans" />} />
          {keys.map((k, i) => (
            <Bar
              key={k}
              dataKey={k}
              stackId="a"
              fill={`var(--color-${k})`}
              radius={i === keys.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
              stroke="var(--card)"
              strokeWidth={1.5}
            />
          ))}
        </BarChart>
      </ChartContainer>
    </Card>
  )
}
