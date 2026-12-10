import { KpiCard } from "@/components/common/KpiCard"
import { overviewKpis } from "@/data/sample"
import { AgentSummaryCard } from "./AgentSummaryCard"
import { HeroCard } from "./HeroCard"
import { PatientList } from "./PatientList"
import { SafetyAlertCard } from "./SafetyAlertCard"
import { TasksDue } from "./TasksDue"

/** Step 1 — Shift overview */
export function OverviewScreen() {
  return (
    <>
      <section className="mb-6 grid grid-cols-[1.35fr_1fr] gap-6">
        <HeroCard />
        <SafetyAlertCard />
      </section>
      <section className="mb-6 grid grid-cols-4 gap-4">
        {overviewKpis.map((k, i) => (
          <KpiCard key={k.id} kpi={k} index={i} />
        ))}
      </section>
      <section className="grid grid-cols-[1fr_360px] items-start gap-6">
        <PatientList />
        <div className="grid gap-6">
          <AgentSummaryCard />
          <TasksDue />
        </div>
      </section>
    </>
  )
}
