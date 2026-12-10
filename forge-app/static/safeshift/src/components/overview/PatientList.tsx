import { useState } from "react"
import { ChevronRight } from "lucide-react"
import { SevBadge } from "@/components/common/SevBadge"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useBundle } from "@/api/useBundle"
import { EmptyState } from "@/components/common/States"
import { SEVERITY } from "@/lib/severity"
import { cn } from "@/lib/utils"

type Filter = "all" | "watch" | "mine"

/** Patients ranked by risk. Beds + initials only (sample data). */
export function PatientList() {
  const [filter, setFilter] = useState<Filter>("all")
  const { data } = useBundle()
  const patients = data?.patients ?? []
  const me = { id: data?.me.initials ?? "" }
  const list = patients.filter((p) =>
    filter === "all" ? true : filter === "watch" ? p.risk === "critical" || p.risk === "high" : p.nurse === me.id,
  )
  const counts = { all: patients.length, watch: patients.filter((p) => p.risk === "critical" || p.risk === "high").length, mine: patients.filter((p) => p.nurse === me.id).length }

  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center gap-3 px-6 pt-5">
        <h3 className="text-[15px] font-semibold tracking-[-0.02em]">Patients by risk</h3>
        <span className="text-[13px] text-muted-foreground">Highest first · updated {data?.header.now}</span>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)} className="ml-auto">
          <TabsList className="h-8! rounded-[9px] border bg-s2 dark:bg-s2">
            {(["all", "watch", "mine"] as const).map((f) => (
              <TabsTrigger key={f} value={f} className="h-[26px]! rounded-md px-2.5 text-[12.5px] data-active:bg-s4! dark:data-active:border-transparent [:root:not(.dark)_&]:data-active:bg-white!">
                {f === "all" ? "All" : f === "watch" ? "Watch" : "Mine"} <span className="font-mono text-[11px] opacity-70">{counts[f]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <div className="grid gap-1 p-3">
        {list.length === 0 && (
          <EmptyState
            className="m-2"
            title={filter === "mine" ? "No patients assigned to you on this shift" : filter === "watch" ? "Nobody on close watch" : `No patients on ${data?.header.ward ?? "this ward"} yet`}
            body={filter === "all" ? "Patients appear here once they're added to the ward project (or load the sample ward in setup)." : undefined}
          />
        )}
        {list.map((p, i) => {
          const sev = SEVERITY[p.risk]
          return (
            <div
              key={p.key}
              role="button"
              tabIndex={0}
              className="group ss-fade-up relative grid cursor-pointer grid-cols-[4px_56px_1fr_150px_128px_20px] items-center gap-4 rounded-xl py-3 pr-3 transition-colors hover:bg-s2"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <span
                className="h-10 rounded-r"
                style={{ background: sev.color, boxShadow: p.risk === "critical" ? `0 0 12px ${sev.color}` : undefined }}
              />
              <div className="flex h-12 w-14 flex-col items-center justify-center rounded-[10px] border bg-s2 group-hover:bg-s3">
                <span className="font-mono text-[17px] leading-none font-semibold tracking-[-0.04em]">{p.bed}</span>
                <span className="mt-0.5 font-mono text-[9.5px] tracking-[0.08em] text-muted-foreground">BED</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-semibold tracking-[-0.01em]">
                  {p.initials} <span className="text-[13px] font-normal text-muted-foreground">{p.age}y</span>
                  {p.tags.map((t) => (
                    <span key={t} className="inline-flex h-[22px] items-center rounded-md border bg-s2 px-2 text-[11.5px] font-medium text-text-2">{t}</span>
                  ))}
                </div>
                <div className="mt-0.5 truncate text-[13px] text-text-2">{p.why}</div>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <SevBadge level={p.risk} />
                  <span className="font-mono text-xs text-muted-foreground">NEWS2 {p.news2}</span>
                </div>
                <Progress
                  value={p.score}
                  aria-label={`Risk ${p.score} of 100`}
                  className="h-1.5 bg-s3"
                  indicatorStyle={{ background: `linear-gradient(90deg, color-mix(in srgb, ${sev.color} 55%, transparent), ${sev.color})` }}
                />
              </div>
              <div className="min-w-0 text-[12.5px]">
                <div className={cn("font-mono text-[13px] font-semibold", p.due === "Now" && "text-crit")}>{p.due}</div>
                <div className="truncate text-muted-foreground">{p.next}</div>
              </div>
              <ChevronRight className="size-4 text-faint opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
            </div>
          )
        })}
      </div>
    </Card>
  )
}
