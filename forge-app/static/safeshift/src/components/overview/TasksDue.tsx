import { Check } from "lucide-react"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { EmptyState } from "@/components/common/States"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { useCompleteTask } from "@/api/hooks"
import { useBundle } from "@/api/useBundle"
import { cn } from "@/lib/utils"

/** Timeline of open tasks (done ones drop off). One click completes a task in Jira. */
export function TasksDue() {
  const { data, ward } = useBundle()
  const complete = useCompleteTask(ward)
  const tasks = (data?.tasks ?? []).filter((t) => !t.done)
  const overdue = tasks.filter((t) => t.state === "overdue").length
  const until = tasks.length ? tasks[Math.min(tasks.length - 1, 4)].time : data?.header.handoverAt
  const shown = tasks.slice(0, 6)
  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center gap-3 px-6 pt-5">
        <h3 className="text-[15px] font-semibold tracking-[-0.02em]">{tasks.length ? `Due before ${until}` : "Tasks"}</h3>
        {overdue > 0 && <Badge variant="critical" className="ml-auto">{overdue} overdue</Badge>}
      </div>
      {shown.length === 0 ? (
        <EmptyState className="m-5" icon={<Check />} title="All tasks done" body="Nothing left on the list for this shift." />
      ) : (
        <ol className="px-6 pt-4 pb-5">
          {shown.map((t, i) => (
            <li key={t.key} className="group relative grid grid-cols-[48px_16px_1fr_auto] items-center gap-3 py-2.5">
              <span className="font-mono text-[12.5px] text-text-2">{t.time}</span>
              <button
                type="button"
                onClick={() => complete.mutate(t.key)}
                aria-label={`Mark ${t.what} for bed ${t.bed} done`}
                title="Mark done"
                className={cn(
                  "relative z-10 grid size-2.5 place-items-center justify-self-center rounded-full border-2 border-faint bg-background transition-all hover:size-4 hover:border-brand hover:bg-brand-soft focus-visible:size-4",
                  t.state === "overdue" && "border-crit bg-crit shadow-[0_0_10px_var(--sev-critical)]",
                  t.state === "due" && "border-high",
                )}
              >
                <Check className="hidden size-2.5 text-brand group-hover:block" strokeWidth={3} />
              </button>
              {i < shown.length - 1 && <span aria-hidden className="absolute top-1/2 left-[67px] h-full w-0.5 bg-line-strong" />}
              <span className="text-[13.5px] font-medium">
                {t.what} <span className="font-normal text-muted-foreground">· Bed {t.bed}</span>
              </span>
              {t.state === "overdue" ? <Badge variant="critical">Overdue</Badge> : <NurseAvatar id={t.who} size="sm" />}
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}
