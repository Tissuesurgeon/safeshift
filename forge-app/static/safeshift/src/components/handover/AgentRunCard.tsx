import { Check } from "lucide-react"
import { Orb } from "@/components/common/Orb"
import { Card } from "@/components/ui/card"
import { agentRunSteps } from "@/data/sample"
import { cn } from "@/lib/utils"

/** Left rail while the agent writes: what it is doing right now. */
export function AgentRunCard({ progress, elapsed }: { progress: number; elapsed: number }) {
  const done = progress >= 1
  const k = done ? agentRunSteps.length : progress < 0.1 ? progress * 20 : Math.min(agentRunSteps.length - 0.5, 2 + ((progress - 0.1) / 0.9) * 4)
  return (
    <Card className="sticky top-[152px] gap-0 p-6">
      <div className="mb-5 flex items-center gap-4">
        <Orb size={56} fast={!done} />
        <div>
          <h3 className="text-[17px] font-semibold tracking-[-0.03em]">{done ? "Handover ready" : "Agent is writing…"}</h3>
          <p className="text-[13px] text-muted-foreground">{done ? "Check it, then publish to Confluence" : "Using Ward B notes since 19:00"}</p>
        </div>
      </div>
      <ol className="grid gap-1" aria-live="polite">
        {agentRunSteps.map(([label, count], i) => {
          const st = k >= i + 1 || done ? "done" : k > i ? "now" : "todo"
          return (
            <li
              key={label}
              className={cn(
                "flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13.5px] text-faint transition-all",
                st === "done" && "text-text-2",
                st === "now" && "bg-s2 text-foreground",
              )}
            >
              <span
                className={cn(
                  "grid size-[22px] flex-none place-items-center rounded-full border-[1.5px] border-line-strong",
                  st === "done" && "border-brand bg-brand text-brand-ink",
                  st === "now" && "ss-spinner",
                )}
              >
                {st === "done" && <Check className="size-3" strokeWidth={3.4} />}
              </span>
              {label}
              <span className="ml-auto font-mono text-[11.5px]">{st !== "todo" ? count : ""}</span>
            </li>
          )
        })}
      </ol>
      <div className="mt-5 grid gap-2 border-t pt-4 text-[12.5px] text-muted-foreground">
        <div className="flex justify-between">Sources <b className="font-mono font-medium text-text-2">Jira · 27 items</b></div>
        <div className="flex justify-between">Patient details <b className="font-mono font-medium text-text-2">Beds + initials only</b></div>
        <div className="flex justify-between">Time so far <b className="font-mono font-medium text-text-2">{elapsed.toFixed(1)}s</b></div>
      </div>
    </Card>
  )
}
