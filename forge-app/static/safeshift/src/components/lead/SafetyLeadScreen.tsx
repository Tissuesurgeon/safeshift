import { Download, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { KpiCard } from "@/components/common/KpiCard"
import { PageHead } from "@/components/common/PageHead"
import { ErrorCard, SkeletonCard } from "@/components/common/States"
import { Button } from "@/components/ui/button"
import { useExportCsv, useLeadDashboard, usePatterns } from "@/api/hooks"
import { flow, useFlow } from "@/store/flow"
import { HeatGrid } from "./HeatGrid"
import { LearningSummary } from "./LearningSummary"
import { PatternCards } from "./PatternCards"
import { WeeklyChart } from "./WeeklyChart"

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }))
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** Safety lead view — patterns, trends, heat grid and the learning summary. */
export function SafetyLeadScreen() {
  const range = useFlow((s) => s.leadRange)
  const q = useLeadDashboard(range)
  const exp = useExportCsv()
  const top = usePatterns().data?.patterns.find((p) => p.status !== "dismissed" && p.status !== "resolved")
  return (
    <>
      <PageHead
        eyebrow="Safety lead view · all wards"
        title="What's happening across the wards"
        sub="The agent links every incident report and finds patterns. You decide what goes into nurses' handovers."
        right={
          <div className="flex gap-2">
            <Button
              variant="soft"
              size="lg"
              disabled={exp.isPending}
              onClick={() =>
                exp.mutate(range, {
                  onSuccess: (r) => {
                    download(r.filename, r.csv)
                    toast.success("Export ready", { description: `${r.rows} incidents · no free-text descriptions` })
                  },
                })
              }
            >
              <Download /> Export
            </Button>
            <Button variant="agent" size="lg" onClick={() => flow.setCmd(true, true, top ? `Why is ${top.wards[0]} getting ${top.title.split(" on ")[0].toLowerCase()} alerts?` : "What safety trends are we seeing this month?")}><Sparkles /> Ask about trends</Button>
          </div>
        }
      />
      {q.error ? (
        <div className="mb-6"><ErrorCard error={q.error} onRetry={() => void q.refetch()} /></div>
      ) : (
        <section className="mb-6 grid grid-cols-4 gap-4">
          {q.data ? q.data.kpis.map((k, i) => <KpiCard key={k.id} kpi={k} index={i} />) : [0, 1, 2, 3].map((i) => <SkeletonCard key={i} lines={2} />)}
        </section>
      )}
      <PatternCards />
      <section className="mb-6 grid grid-cols-[1.5fr_1fr] items-stretch gap-6">
        <WeeklyChart />
        <HeatGrid />
      </section>
      <LearningSummary />
    </>
  )
}
