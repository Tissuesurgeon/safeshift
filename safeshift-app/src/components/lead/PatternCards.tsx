import { Check, Megaphone, Sparkles } from "lucide-react"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { SevBadge } from "@/components/common/SevBadge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { patterns } from "@/data/sample"
import type { Pattern } from "@/data/types"
import { approvePattern, dismissPattern } from "@/lib/actions"
import { SEVERITY } from "@/lib/severity"
import { cn } from "@/lib/utils"
import { useFlow } from "@/store/flow"

function MiniBars({ bars, color }: { bars: number[]; color: string }) {
  return (
    <div className="ml-auto flex h-7 items-end gap-[3px]" aria-hidden>
      {bars.map((v, i) => (
        <i key={i} className="w-1.5 rounded-[2px] bg-s4" style={{ height: 6 + v * 4, background: i >= bars.length - 3 ? color : undefined }} />
      ))}
    </div>
  )
}

function ApproveDialog({ p }: { p: Pattern }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="brand" size="sm" className="h-8"><Check /> Add to handovers</Button>
      </DialogTrigger>
      <DialogContent className="gap-5 rounded-2xl border border-line-strong bg-s1 p-6 shadow-float sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold tracking-[-0.03em]">Add this alert to nurses' handovers?</DialogTitle>
          <DialogDescription className="text-text-2">
            <b className="text-foreground">{p.title}.</b> Nurses on Wards B and C will see it at the top of every handover from 19:00 tonight. You can remove it at any time.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-xl border border-high/30 bg-high-soft p-3.5 text-[13px] text-text-2">
          <b className="text-foreground">What nurses will see:</b> "Late insulin doses on the 22:00 round. Check pump alarms are loud enough and double-check insulin is given on time."
        </div>
        <DialogFooter className="gap-2">
          <DialogClose asChild><Button variant="soft" size="lg">Not now</Button></DialogClose>
          <DialogClose asChild><Button variant="brand" size="lg" onClick={() => approvePattern(p.id)}><Megaphone /> Add to handovers</Button></DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function PatternCards() {
  const approved = useFlow((s) => s.approvedPatterns)
  const dismissed = useFlow((s) => s.dismissedPatterns)
  return (
    <section id="lead-patterns" className="mb-6 grid grid-cols-3 gap-4">
      {patterns.map((p, i) => {
        const sev = SEVERITY[p.severity]
        const isApproved = approved.includes(p.id)
        const isDismissed = dismissed.includes(p.id)
        return (
          <Card
            key={p.id}
            className={cn("ss-lift ss-fade-up gap-3 p-5 hover:border-line-strong", p.severity === "critical" && "ss-crit-wash border-crit/35", isDismissed && "opacity-50")}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="flex items-center gap-2">
              <SevBadge level={p.severity} />
              {p.status === "in-handovers" && <Badge variant="ok" className="ml-auto"><Megaphone />In handovers</Badge>}
              {p.status === "needs-review" && !isApproved && <Badge variant="agent" className="ml-auto"><Sparkles />New · needs you</Badge>}
            </div>
            <h4 className="text-base leading-snug font-semibold tracking-[-0.025em]">{p.title}</h4>
            <div className="flex items-baseline gap-2">
              <span className="text-[32px] leading-none font-semibold tracking-[-0.05em]">{p.count}</span>
              <span className="text-[13px] text-muted-foreground">{p.unit}</span>
            </div>
            <p className="text-[13px] text-text-2">{p.detail}</p>
            <div className="mt-auto flex items-center gap-2 border-t pt-3">
              {p.status === "in-handovers" && p.approvedBy && (
                <>
                  <NurseAvatar id={p.approvedBy} size="sm" />
                  <span className="text-xs text-muted-foreground">Approved {p.approvedOn}</span>
                </>
              )}
              {p.status === "needs-review" && (isApproved ? (
                <Badge variant="ok"><Megaphone />Now in handovers</Badge>
              ) : isDismissed ? (
                <span className="text-xs text-muted-foreground">Dismissed</span>
              ) : (
                <>
                  <ApproveDialog p={p} />
                  <Button variant="soft" size="sm" className="h-8" onClick={() => dismissPattern(p.id)}>Dismiss</Button>
                </>
              ))}
              {p.status === "watching" && <span className="text-xs text-muted-foreground">Watching since {p.watchingSince}</span>}
              <MiniBars bars={p.bars} color={sev.color} />
            </div>
          </Card>
        )
      })}
    </section>
  )
}
