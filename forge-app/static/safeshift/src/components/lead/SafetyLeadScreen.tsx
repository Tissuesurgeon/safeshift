import { Download, Sparkles } from "lucide-react"
import { KpiCard } from "@/components/common/KpiCard"
import { PageHead } from "@/components/common/PageHead"
import { Button } from "@/components/ui/button"
import { leadKpis } from "@/data/sample"
import { flow } from "@/store/flow"
import { HeatGrid } from "./HeatGrid"
import { LearningSummary } from "./LearningSummary"
import { PatternCards } from "./PatternCards"
import { WeeklyChart } from "./WeeklyChart"

/** Safety lead view — patterns, trends, heat grid and the learning summary. */
export function SafetyLeadScreen() {
  return (
    <>
      <PageHead
        eyebrow="Safety lead view · all wards"
        title="What's happening across the wards"
        sub="The agent links every incident report and finds patterns. You decide what goes into nurses' handovers."
        right={
          <div className="flex gap-2">
            <Button variant="soft" size="lg"><Download /> Export</Button>
            <Button variant="agent" size="lg" onClick={() => flow.setCmd(true)}><Sparkles /> Ask about trends</Button>
          </div>
        }
      />
      <section className="mb-6 grid grid-cols-4 gap-4">
        {leadKpis.map((k, i) => <KpiCard key={k.id} kpi={k} index={i} />)}
      </section>
      <PatternCards />
      <section className="mb-6 grid grid-cols-[1.5fr_1fr] items-stretch gap-6">
        <WeeklyChart />
        <HeatGrid />
      </section>
      <LearningSummary />
    </>
  )
}
