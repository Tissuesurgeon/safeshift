import { Activity, ArrowRight, BookOpenCheck, Check, Inbox, Radar, Repeat2, RotateCcw, Send, ShieldCheck, Sparkles } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { toast } from "sonner"
import { useHandover, useJob, usePublishHandover } from "@/api/hooks"
import { openUrl } from "@/lib/nav"
import { useBundle } from "@/api/useBundle"
import { cn } from "@/lib/utils"
import { flow, NURSE_STEPS, useFlow, type LeadRange } from "@/store/flow"

/** Second bar: the 4-step shift-change stepper (nurse) or section tabs (safety lead). */
export function FlowBar() {
  const route = useFlow((s) => s.route)
  return (
    <nav className="sticky top-16 z-30 flex h-16 items-center gap-6 border-b bg-glass px-6 backdrop-blur-xl">
      {route === "lead" ? <LeadBar /> : <NurseStepper />}
    </nav>
  )
}

function NurseStepper() {
  const route = useFlow((s) => s.route)
  const { data } = useBundle()
  const left = data?.header.flagsLeft ?? 0
  const idx = NURSE_STEPS.findIndex((s) => s.route === route)

  return (
    <>
      <div className="flex items-center gap-2 text-xs font-medium whitespace-nowrap text-muted-foreground">
        <Repeat2 className="size-4" />
        Shift change · <b className="font-mono font-medium text-foreground">{data?.header.handoverAt ?? "07:00"}</b>
      </div>
      <ol className="flex min-w-0 flex-1 items-center gap-2">
        {NURSE_STEPS.map((s, i) => {
          const done = i < idx
          const active = i === idx
          return (
            <li key={s.route} className="contents">
              <button
                onClick={() => flow.go(s.route)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex h-10 items-center gap-2.5 rounded-xl pr-3.5 pl-1.5 whitespace-nowrap text-muted-foreground transition-colors hover:bg-s2 hover:text-foreground",
                  done && "text-text-2",
                  active && "bg-s2 text-foreground shadow-[inset_0_0_0_1px_var(--line-strong)]",
                )}
              >
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-[9px] border border-line-strong bg-s2 font-mono text-xs font-semibold transition-all",
                    done && "border-brand/35 bg-brand-soft text-brand",
                    active && "border-transparent bg-brand text-brand-ink shadow-[0_0_20px_-2px_var(--brand-glow)]",
                  )}
                >
                  {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span className="font-medium">{s.label}</span>
                {s.route === "notes" && left > 0 && i >= idx && (
                  <span className="rounded-full bg-crit-soft px-1.5 font-mono text-[11px] font-semibold text-crit">{left}</span>
                )}
              </button>
              {i < NURSE_STEPS.length - 1 && (
                <span className="relative h-0.5 max-w-16 min-w-3 flex-1 overflow-hidden rounded bg-line-strong">
                  {done && <span className="absolute inset-0 bg-linear-to-r from-brand to-brand-2" />}
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <div className="ml-auto">
        {route === "overview" && (
          <Button variant="brand" size="lg" onClick={() => flow.go("notes")}>
            Review notes <ArrowRight />
          </Button>
        )}
        {route === "notes" && (
          <Button variant="agent" size="lg" onClick={() => flow.go("handover")}>
            <Sparkles /> Write handover
          </Button>
        )}
        {route === "handover" && (
          <PublishButton />
        )}
        {route === "published" && (
          <Button variant="soft" size="lg" onClick={() => flow.go("overview")}>
            <RotateCcw /> Back to overview
          </Button>
        )}
      </div>
    </>
  )
}

const LEAD_SECTIONS = [
  { id: "patterns", label: "Patterns", icon: Radar },
  { id: "trends", label: "Trends", icon: Activity },
  { id: "learning", label: "Learning", icon: BookOpenCheck },
  { id: "incidents", label: "Incidents", icon: Inbox, count: 24 },
]

function LeadBar() {
  const range = useFlow((s) => s.leadRange)
  return (
    <>
      <div className="flex items-center gap-2 text-xs font-medium whitespace-nowrap text-muted-foreground">
        <ShieldCheck className="size-4" />
        Safety lead · <b className="font-mono font-medium text-foreground">All wards</b>
      </div>
      <Tabs
        defaultValue="patterns"
        onValueChange={(v) => document.getElementById(`lead-${v}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
        className="flex-1"
      >
        <TabsList variant="line" className="h-10! gap-1">
          {LEAD_SECTIONS.map((s) => (
            <TabsTrigger
              key={s.id}
              value={s.id}
              className="h-9! gap-2 rounded-[10px] px-3.5 after:hidden data-active:bg-s2! data-active:text-foreground data-active:shadow-[inset_0_0_0_1px_var(--line-strong)]!"
            >
              <s.icon /> {s.label}
              {s.count && <Badge variant="neutral" className="h-5 font-mono">{s.count}</Badge>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <ToggleGroup
        type="single"
        value={range}
        onValueChange={(v) => v && flow.setLeadRange(v as LeadRange)}
        spacing={0}
        className="ml-auto rounded-[9px] border bg-s2 p-[3px]"
        aria-label="Time range"
      >
        {(
          [
            ["7d", "7d"],
            ["30d", "30d"],
            ["8w", "8 weeks"],
          ] as const
        ).map(([v, l]) => (
          <ToggleGroupItem
            key={v}
            value={v}
            size="sm"
            className="h-[26px]! rounded-md! px-2.5 text-[12.5px] text-muted-foreground data-[state=on]:bg-s4 data-[state=on]:text-foreground [:root:not(.dark)_&]:data-[state=on]:bg-white [:root:not(.dark)_&]:data-[state=on]:shadow-sm"
          >
            {l}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </>
  )
}

/** Human in the loop: publishing only happens here, when the nurse presses it. */
function PublishButton() {
  const { ward } = useBundle()
  const jobId = useFlow((s) => s.handoverJobId)
  const job = useJob(jobId, 800)
  const saved = useHandover(ward)
  const pub = usePublishHandover(ward)
  const ready = jobId ? job.data?.status === "done" : !!saved.data?.draft
  return (
    <Button
      variant="brand"
      size="lg"
      disabled={!ready || pub.isPending}
      onClick={() =>
        pub.mutate(jobId, {
          onSuccess: (r) => {
            flow.go("published")
            toast.success(r.inApp ? "Handover saved" : "Handover published", {
              description: `${r.ward} · Day team notified`,
              ...(r.url ? { action: { label: "Open", onClick: () => void openUrl(r.url!) } } : {}),
            })
          },
        })
      }
    >
      {pub.isPending ? <span className="ss-spinner size-4 rounded-full" /> : <Send />} {pub.isPending ? "Publishing…" : "Publish handover"}
    </Button>
  )
}
