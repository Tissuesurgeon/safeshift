import { KpiCard } from "@/components/common/KpiCard"
import { ErrorCard, SkeletonCard } from "@/components/common/States"
import { useBundle } from "@/api/useBundle"
import { AgentSummaryCard } from "./AgentSummaryCard"
import { HeroCard } from "./HeroCard"
import { PatientList } from "./PatientList"
import { SafetyAlertCard } from "./SafetyAlertCard"
import { TasksDue } from "./TasksDue"

/** Step 1 — Shift overview */
export function OverviewScreen() {
  const { data, isPending, error, refetch } = useBundle()
  if (error && !data) return <ErrorCard error={error} onRetry={() => void refetch()} title="Couldn't load the shift" />
  return (
    <>
      <section className="mb-6 grid grid-cols-[1.35fr_1fr] gap-6">
        {isPending ? <SkeletonCard lines={6} height={380} /> : <HeroCard />}
        {isPending ? <SkeletonCard lines={6} height={380} /> : <SafetyAlertCard />}
      </section>
      <section className="mb-6 grid grid-cols-4 gap-4">
        {isPending || !data
          ? Array.from({ length: 4 }, (_, i) => <SkeletonCard key={i} lines={2} height={130} />)
          : data.kpis.map((k, i) => <KpiCard key={k.id} kpi={k} index={i} />)}
      </section>
      <section className="grid grid-cols-[1fr_360px] items-start gap-6">
        {isPending ? <SkeletonCard lines={8} height={420} /> : <PatientList />}
        <div className="grid gap-6">
          {isPending ? <SkeletonCard lines={3} /> : <AgentSummaryCard />}
          {isPending ? <SkeletonCard lines={5} /> : <TasksDue />}
        </div>
      </section>
    </>
  )
}
