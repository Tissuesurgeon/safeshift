import { Check, CheckCheck, ExternalLink, HandHeart, History, Link } from "lucide-react"
import { toast } from "sonner"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { HandoverDoc } from "@/components/handover/HandoverDoc"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { dayTeamReads, nurses } from "@/data/sample"
import { acknowledgeHandover } from "@/lib/actions"
import { cn } from "@/lib/utils"
import { useFlow } from "@/store/flow"

/** Step 4 — Handover sent: the published Confluence page + who has read it. */
export function PublishedScreen() {
  const ack = useFlow((s) => s.acknowledged)
  const read = dayTeamReads.filter((r) => r.tone === "ok").length
  return (
    <>
      <div className="ss-pub-banner ss-fade-up mb-6 flex items-center gap-4 rounded-2xl border border-brand/30 px-5 py-4 shadow-card">
        <span className="grid size-10 place-items-center rounded-xl bg-brand text-brand-ink shadow-[0_0_24px_-4px_var(--brand-glow)]">
          <CheckCheck className="size-5" strokeWidth={2.6} />
        </span>
        <div>
          <b className="text-[15px] tracking-[-0.02em]">Handover published to Confluence</b>
          <p className="text-[13px] text-text-2">The day team was notified at 06:58. Safety alert pinned at the top.</p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="soft" size="sm" className="h-8"><ExternalLink /> Open in Confluence</Button>
          <Button variant="soft" size="sm" className="h-8" onClick={() => toast.success("Link copied", { description: "Paste it anywhere in Jira or Confluence" })}><Link /> Copy link</Button>
        </div>
      </div>
      <div className="grid grid-cols-[1fr_320px] items-start gap-6">
        <HandoverDoc progress={1} state="published" />
        <Card className="sticky top-[152px] gap-4 p-6">
          <div className="flex items-center justify-between">
            <b className="tracking-[-0.02em]">Day team</b>
            <Badge variant="ok">{read} of {dayTeamReads.length} read</Badge>
          </div>
          <Separator />
          {dayTeamReads.map((r) => (
            <div key={r.who} className="flex items-center gap-3 text-[13.5px]">
              <NurseAvatar id={r.who} />
              <div>
                <div className="font-semibold">{nurses[r.who].name}</div>
                <div className="text-xs text-muted-foreground">{nurses[r.who].role}</div>
              </div>
              <span className={cn("ml-auto font-mono text-xs", r.tone === "ok" && "text-brand", r.tone === "neutral" && "text-text-2", r.tone === "none" && "text-faint")}>{r.status}</span>
            </div>
          ))}
          <div className="grid gap-3 rounded-[14px] border border-dashed border-line-strong bg-s2 p-5 text-center">
            <p className="text-[13px] text-muted-foreground">Taking over this shift?</p>
            {ack ? (
              <Badge variant="ok" className="h-8 justify-self-center px-3.5"><Check strokeWidth={2.6} />You've taken over · 07:05</Badge>
            ) : (
              <Button variant="brand" size="lg" onClick={acknowledgeHandover}><HandHeart /> I've read the handover</Button>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><History className="size-4" /> Next handover: 19:00 tonight</div>
        </Card>
      </div>
    </>
  )
}
