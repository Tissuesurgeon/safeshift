import { Check, TriangleAlert } from "lucide-react"
import { Orb } from "@/components/common/Orb"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { Job } from "@/shared/types"

/** Left rail while the agent writes: what it is doing right now (from the job's steps). */
export function AgentRunCard({ job, elapsed, ward, source, frozenAt, onRetry }: {
  job?: Pick<Job, "steps" | "status" | "error">
  elapsed: number
  ward: string
  source?: "llm" | "template"
  frozenAt?: number | null
  onRetry?: () => void
}) {
  const failed = job?.status === "error"
  const done = job?.status === "done" && frozenAt == null
  const steps = job?.steps ?? []
  const frozenK = frozenAt != null ? frozenAt * steps.length : null
  return (
    <Card className="sticky top-[152px] gap-0 p-6">
      <div className="mb-5 flex items-center gap-4">
        <Orb size={56} fast={!done && !failed} />
        <div>
          <h3 className="text-[17px] font-semibold tracking-[-0.03em]">{failed ? "That didn't finish" : done ? "Handover ready" : "Agent is writing…"}</h3>
          <p className="text-[13px] text-muted-foreground">
            {failed ? "Nothing was published." : done ? "Check it, then publish to Confluence" : `Using ${ward} notes from this shift`}
          </p>
        </div>
      </div>
      {failed ? (
        <div className="grid gap-3 rounded-xl border border-crit/30 bg-crit-soft p-4 text-[13px]">
          <span className="flex items-center gap-2 font-semibold"><TriangleAlert className="size-4 text-crit" /> {job?.error ?? "The job failed."}</span>
          {onRetry && <Button variant="soft" size="sm" className="w-fit" onClick={onRetry}>Try again</Button>}
        </div>
      ) : (
        <ol className="grid gap-1" aria-live="polite">
          {(steps.length ? steps : [{ label: "Starting…", state: "active" as const }]).map((step, i) => {
            const st = frozenK != null ? (frozenK >= i + 1 ? "done" : frozenK > i ? "active" : "pending") : step.state
            return (
              <li
                key={step.label}
                className={cn(
                  "flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13.5px] text-faint transition-all",
                  st === "done" && "text-text-2",
                  st === "active" && "bg-s2 text-foreground",
                )}
              >
                <span
                  className={cn(
                    "grid size-[22px] flex-none place-items-center rounded-full border-[1.5px] border-line-strong",
                    st === "done" && "border-brand bg-brand text-brand-ink",
                    st === "active" && "ss-spinner",
                  )}
                >
                  {st === "done" && <Check className="size-3" strokeWidth={3.4} />}
                </span>
                {step.label}
              </li>
            )
          })}
        </ol>
      )}
      <div className="mt-5 grid gap-2 border-t pt-4 text-[12.5px] text-muted-foreground">
        <div className="flex justify-between">Written by <b className="font-mono font-medium text-text-2">{source === "template" ? "Templates (AI off)" : source === "llm" ? "Forge LLM" : "…"}</b></div>
        <div className="flex justify-between">Patient details <b className="font-mono font-medium text-text-2">Beds + initials only</b></div>
        <div className="flex justify-between">Time so far <b className="font-mono font-medium text-text-2">{elapsed.toFixed(1)}s</b></div>
      </div>
    </Card>
  )
}
