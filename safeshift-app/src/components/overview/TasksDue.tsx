import { NurseAvatar } from "@/components/common/NurseAvatar"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { tasks } from "@/data/sample"
import { cn } from "@/lib/utils"

/** Timeline of tasks due before 07:30. */
export function TasksDue() {
  const overdue = tasks.filter((t) => t.state === "overdue").length
  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center gap-3 px-6 pt-5">
        <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Due before 07:30</h3>
        {overdue > 0 && <Badge variant="critical" className="ml-auto">{overdue} overdue</Badge>}
      </div>
      <ol className="px-6 pt-4 pb-5">
        {tasks.map((t, i) => (
          <li key={i} className="relative grid grid-cols-[48px_16px_1fr_auto] items-center gap-3 py-2.5">
            <span className="font-mono text-[12.5px] text-text-2">{t.time}</span>
            <span
              className={cn(
                "relative z-10 size-2.5 justify-self-center rounded-full border-2 border-faint bg-background",
                t.state === "overdue" && "border-crit bg-crit shadow-[0_0_10px_var(--sev-critical)]",
                t.state === "due" && "border-high",
              )}
            />
            {i < tasks.length - 1 && <span aria-hidden className="absolute top-1/2 left-[67px] h-full w-0.5 bg-line-strong" />}
            <span className="text-[13.5px] font-medium">
              {t.what} <span className="font-normal text-muted-foreground">· Bed {t.bed}</span>
            </span>
            {t.state === "overdue" ? <Badge variant="critical">Overdue</Badge> : <NurseAvatar id={t.who} size="sm" />}
          </li>
        ))}
      </ol>
    </Card>
  )
}
