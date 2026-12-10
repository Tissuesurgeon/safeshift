import { useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Check, Eye, Megaphone, Radar, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { useStaff } from "@/components/common/NurseAvatar"
import { SevBadge } from "@/components/common/SevBadge"
import { EmptyState, ErrorCard, SkeletonCard } from "@/components/common/States"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useApprovePattern, useJob, usePatternAction, usePatterns, useStartJob } from "@/api/hooks"
import { SEVERITY } from "@/lib/severity"
import { cn } from "@/lib/utils"
import type { Pattern } from "@/shared/types"

function MiniBars({ bars, color }: { bars: number[]; color: string }) {
  const max = Math.max(1, ...bars)
  return (
    <div className="ml-auto flex h-7 items-end gap-[3px]" aria-label={`Weekly counts: ${bars.join(", ")}`}>
      {bars.map((v, i) => (
        <i key={i} className="w-1.5 rounded-[2px] bg-s4" style={{ height: 6 + (v / max) * 22, background: i >= bars.length - 2 ? color : undefined }} />
      ))}
    </div>
  )
}

const joinWards = (w: string[]) => (w.length > 1 ? `${w.slice(0, -1).join(", ")} and ${w[w.length - 1]}` : w[0] ?? "")
const ago = (iso?: string) => {
  if (!iso) return ""
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`
}

function ApproveDialog({ p }: { p: Pattern }) {
  const approve = useApprovePattern()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(p.alertText)
  const [wards, setWards] = useState<string[]>(p.wards)
  const [days, setDays] = useState<"7" | "14">("14")
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setText(p.alertText); setWards(p.wards) } }}>
      <DialogTrigger asChild>
        <Button variant="brand" size="sm" className="h-8"><Check /> Add to handovers</Button>
      </DialogTrigger>
      <DialogContent className="gap-5 rounded-2xl border border-line-strong bg-s1 p-6 shadow-float sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold tracking-[-0.03em]">Add this alert to nurses' handovers?</DialogTitle>
          <DialogDescription className="text-text-2">
            <b className="text-foreground">{p.title}.</b> Nurses on {joinWards(wards)} will see it on their overview and at the top of every {p.shift} handover. You can remove it at any time.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor={`alert-${p.id}`} className="text-[12.5px] text-text-2">What nurses will see</Label>
          <Textarea id={`alert-${p.id}`} value={text} onChange={(e) => setText(e.target.value)} rows={4} className="resize-none rounded-[10px] border-high/30 bg-high-soft text-[13.5px] leading-relaxed" />
        </div>
        {p.wards.length > 1 && (
          <div className="flex flex-wrap gap-4">
            {p.wards.map((w) => (
              <Label key={w} className="flex items-center gap-2 text-[13px] font-normal">
                <Checkbox checked={wards.includes(w)} onCheckedChange={(c) => setWards(c ? [...wards, w] : wards.filter((x) => x !== w))} className="data-checked:border-brand data-checked:bg-brand data-checked:text-brand-ink" />
                {w}
              </Label>
            ))}
          </div>
        )}
        <div className="flex items-center gap-3 text-[13px] text-text-2">
          Show for
          <ToggleGroup type="single" value={days} onValueChange={(v) => v && setDays(v as "7" | "14")} spacing={0} className="rounded-[9px] border bg-s2 p-[3px]">
            <ToggleGroupItem value="7" size="sm" className="h-7! rounded-md! px-3 data-[state=on]:bg-s4">7 days</ToggleGroupItem>
            <ToggleGroupItem value="14" size="sm" className="h-7! rounded-md! px-3 data-[state=on]:bg-s4">14 days</ToggleGroupItem>
          </ToggleGroup>
        </div>
        <DialogFooter className="gap-2">
          <DialogClose asChild><Button variant="soft" size="lg">Not now</Button></DialogClose>
          <Button
            variant="brand"
            size="lg"
            disabled={approve.isPending || !wards.length || text.trim().length < 10}
            onClick={() =>
              approve.mutate(
                { id: p.id, alertText: text.trim(), wards, days: days === "7" ? 7 : 14 },
                {
                  onSuccess: (r) => {
                    setOpen(false)
                    toast.success("Pattern added to handovers", { description: `${joinWards(r.pattern.wards)} will see it from ${r.from}` })
                  },
                },
              )
            }
          >
            <Megaphone /> Add to handovers
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ScanButton() {
  const qc = useQueryClient()
  const start = useStartJob("patterns.scanNow")
  const [id, setId] = useState<string | null>(null)
  const job = useJob<{ candidates?: number; changed?: number }>(id, 1000)
  useEffect(() => {
    if (job.data?.status === "done") {
      toast.success("Scan finished", { description: `${job.data.result?.candidates ?? 0} patterns found` })
      setId(null)
      void qc.invalidateQueries({ queryKey: ["patterns.list"] })
    } else if (job.data?.status === "error") {
      toast.error("Scan didn't finish", { description: job.data.error })
      setId(null)
    }
  }, [job.data, qc])
  const busy = !!id || start.isPending
  return (
    <Button variant="agent" size="sm" className="h-8" disabled={busy} onClick={() => start.mutate({}, { onSuccess: (r) => setId(r.jobId) })}>
      {busy ? <span className="ss-spinner size-3.5 rounded-full" /> : <Radar />} {busy ? "Scanning…" : "Run scan now"}
    </Button>
  )
}

function Approver({ p }: { p: Pattern }) {
  const name = p.approvedByName ?? "Safety lead"
  const initials = name.split(/\s+/).map((x) => x[0]).join("").slice(0, 2).toUpperCase()
  const staff = useStaff(initials)
  return (
    <span className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="grid size-6 place-items-center rounded-full text-[10px] font-semibold text-white" style={{ background: `oklch(0.62 0.13 ${staff.hue ?? 162})` }}>{initials}</span>
      Approved by {name} · {ago(p.approvedOn)}
    </span>
  )
}

export function PatternCards() {
  const q = usePatterns()
  const dismiss = usePatternAction("dismiss")
  const watch = usePatternAction("watch")
  const undo = usePatternAction("undo")
  const lead = !!q.data?.isSafetyLead
  const list = (q.data?.patterns ?? []).filter((p) => p.status !== "resolved")

  const header = (
    <div className="mb-3 flex items-center gap-3">
      <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em]"><Radar className="size-4 text-brand" /> Patterns the agent found</h3>
      {!lead && q.data && <span className="text-xs text-muted-foreground">Only safety leads can approve</span>}
      <span className="ml-auto">{lead && <ScanButton />}</span>
    </div>
  )

  if (q.isPending) return <section id="lead-patterns" className="mb-6">{header}<div className="grid grid-cols-3 gap-4"><SkeletonCard lines={4} /><SkeletonCard lines={4} /><SkeletonCard lines={4} /></div></section>
  if (q.error) return <section id="lead-patterns" className="mb-6">{header}<ErrorCard error={q.error} onRetry={() => void q.refetch()} /></section>
  if (!list.length) {
    return (
      <section id="lead-patterns" className="mb-6">
        {header}
        <EmptyState icon={<Radar />} title="No patterns right now" body="The agent checks every hour and after each new incident. Load the sample ward to see two example patterns." />
      </section>
    )
  }

  return (
    <section id="lead-patterns" className="mb-6">
      {header}
      <div className="grid grid-cols-3 gap-4">
        {list.map((p, i) => {
          const sevKey = p.status === "watching" ? "watching" : p.severity
          const sev = SEVERITY[sevKey]
          const dismissed = p.status === "dismissed"
          return (
            <Card
              key={p.id}
              className={cn("ss-lift ss-fade-up gap-3 p-5 hover:border-line-strong", p.severity === "critical" && !dismissed && "ss-crit-wash border-crit/35", dismissed && "opacity-50")}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="flex items-center gap-2">
                <SevBadge level={sevKey} />
                {p.status === "in-handovers" && <Badge variant="ok" className="ml-auto"><Megaphone />In handovers</Badge>}
                {p.status === "needs-review" && <Badge variant="agent" className="ml-auto"><Sparkles />New · needs you</Badge>}
                {p.status === "watching" && <Badge variant="neutral" className="ml-auto"><Eye />Watching</Badge>}
              </div>
              <h4 className="text-base leading-snug font-semibold tracking-[-0.025em]">{p.title}</h4>
              <div className="flex items-baseline gap-2">
                <span className="text-[32px] leading-none font-semibold tracking-[-0.05em]">{p.count}</span>
                <span className="text-[13px] text-muted-foreground">{p.unit} · usually {p.baseline < 1 ? "under 1" : p.baseline.toFixed(1)}</span>
              </div>
              <p className="text-[13px] text-text-2">{p.detail}</p>
              <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
                {p.status === "in-handovers" && <Approver p={p} />}
                {p.status === "needs-review" && lead && (
                  <>
                    <ApproveDialog p={p} />
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="soft" size="sm" className="h-8" aria-label="Watch quietly" onClick={() => watch.mutate(p.id)}><Eye /></Button>
                      </TooltipTrigger>
                      <TooltipContent>Watch quietly (no alert)</TooltipContent>
                    </Tooltip>
                    <Button
                      variant="soft"
                      size="sm"
                      className="h-8"
                      onClick={() =>
                        dismiss.mutate(p.id, {
                          onSuccess: () => toast("Pattern dismissed", { description: "The agent will keep watching quietly", action: { label: "Undo", onClick: () => undo.mutate(p.id) } }),
                        })
                      }
                    >
                      Dismiss
                    </Button>
                  </>
                )}
                {p.status === "needs-review" && !lead && <span className="text-xs text-muted-foreground">Waiting for the safety lead</span>}
                {p.status === "watching" && <span className="text-xs text-muted-foreground">Watching since {ago(p.watchingSince)}</span>}
                {dismissed && lead && <Button variant="ghost" size="sm" className="h-8" onClick={() => undo.mutate(p.id)}>Undo dismiss</Button>}
                {p.status === "in-handovers" && lead && <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => undo.mutate(p.id)}>Remove</Button>}
                <MiniBars bars={p.bars} color={sev.color} />
              </div>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
