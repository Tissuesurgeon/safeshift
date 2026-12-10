import { Check, ClockAlert, Flag, Sparkles } from "lucide-react"
import { Eyebrow } from "@/components/common/Eyebrow"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { useBundle } from "@/api/useBundle"
import { cn } from "@/lib/utils"
import { flow } from "@/store/flow"

export function ReadinessChecklist() {
  const { data } = useBundle()
  const shift = data?.header
  const notes = data?.notes ?? []
  const left = shift?.flagsLeft ?? 0
  const totalFlags = notes.filter((n) => n.flag).length
  const overdue = (data?.tasks ?? []).filter((t) => t.state === "overdue").length
  const pct = shift?.readinessPct ?? 0
  const done = (shift?.notesReviewed ?? 0) + (shift?.tasksDone ?? 0)
  const total = (shift?.notesTotal ?? 0) + (shift?.tasksTotal ?? 0)
  const alert = data?.alerts[0]

  const rows = [
    { ok: true, icon: Check, label: "All notes read by agent", value: String(notes.length) },
    { ok: left === 0, icon: left ? Flag : Check, label: "Possible incidents checked", value: `${totalFlags - left}/${totalFlags}` },
    { ok: overdue === 0, icon: overdue ? ClockAlert : Check, label: "Overdue tasks", value: overdue ? `${overdue} left` : "None" },
    { ok: true, icon: Check, label: "Safety alert included", value: alert ? alert.title.split(" ").slice(0, 2).join(" ") : "None active" },
  ]

  return (
    <Card className="sticky top-[152px] gap-0 p-6">
      <Eyebrow>Before you hand over</Eyebrow>
      <div className="mt-4 mb-5">
        <div className="mb-2 flex justify-between">
          <b className="text-[22px] font-bold tracking-[-0.04em]">{pct}% ready</b>
          <span className="self-end font-mono text-xs text-muted-foreground">{done}/{total}</span>
        </div>
        <Progress
          value={pct}
          aria-label="Handover readiness"
          className="h-2 bg-s3"
          indicatorClassName="bg-linear-to-r from-brand to-brand-2 shadow-[0_0_12px_var(--brand-glow)]"
        />
      </div>
      {rows.map((r) => (
        <div key={r.label}>
          <Separator />
          <div className="flex items-center gap-3 py-3 text-[13.5px]">
            <span className={cn("grid size-[22px] place-items-center rounded-[7px]", r.ok ? "bg-brand text-brand-ink" : "bg-crit-soft text-crit")}>
              <r.icon className="size-[13px]" strokeWidth={3} />
            </span>
            {r.label}
            <span className="ml-auto font-mono text-[12.5px] text-muted-foreground">{r.value}</span>
          </div>
        </div>
      ))}
      <Button variant="agent" size="lg" className="mt-4 w-full" onClick={() => flow.go("handover")}>
        <Sparkles /> Write handover
      </Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">You can still write it now — unchecked items go in as "to follow up".</p>
    </Card>
  )
}
