import { Check, CheckCheck, Copy, ExternalLink, HandHeart, History, Link } from "lucide-react"
import { toast } from "sonner"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { EmptyState, SkeletonCard } from "@/components/common/States"
import { HandoverDoc } from "@/components/handover/HandoverDoc"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useAckHandover, useHandover, useReads } from "@/api/hooks"
import { useBundle } from "@/api/useBundle"
import { openUrl } from "@/lib/nav"
import { cn } from "@/lib/utils"
import { flow } from "@/store/flow"

function copy(text: string, what: string) {
  void navigator.clipboard?.writeText(text).then(
    () => toast.success(`${what} copied`, { description: "Paste it anywhere in Jira or Confluence" }),
    () => toast.error("Couldn't copy", { description: "Your browser blocked the clipboard." }),
  )
}

/** Step 4: the published handover page + who has read it. */
export function PublishedScreen() {
  const { ward, data } = useBundle()
  const h = useHandover(ward)
  const pub = h.data?.published
  const reads = useReads(ward, !!pub)
  const ack = useAckHandover(ward)

  if (h.isPending) return <SkeletonCard lines={8} />
  if (!pub) {
    return (
      <EmptyState
        icon={<HandHeart />}
        title="No handover published yet"
        body="Write the handover, check it, then press Publish."
        action={<Button variant="agent" onClick={() => flow.go("handover")}>Write handover</Button>}
      />
    )
  }
  const at = pub.publishedAtLabel ?? new Date(pub.publishedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
  const r = reads.data
  const mine = r?.mine || ack.isSuccess
  const nextHandover = data?.header.shift === "Day shift" ? "07:00 tomorrow" : "19:00 tonight"

  return (
    <>
      <div className="ss-pub-banner ss-fade-up mb-6 flex items-center gap-4 rounded-2xl border border-brand/30 px-5 py-4 shadow-card">
        <span className="grid size-10 place-items-center rounded-xl bg-brand text-brand-ink shadow-[0_0_24px_-4px_var(--brand-glow)]">
          <CheckCheck className="size-5" strokeWidth={2.6} />
        </span>
        <div>
          <b className="text-[15px] tracking-[-0.02em]">{pub.inApp ? "Handover saved in SafeShift" : "Handover published to Confluence"}</b>
          <p className="text-[13px] text-text-2">
            {pub.inApp ? "Confluence isn't connected, so the day team reads it here." : `Published by ${pub.publishedByName} at ${at}${pub.version && pub.version > 1 ? ` · version ${pub.version}` : ""}.`}
            {pub.draft.sections.some((s) => s.kind === "alert") && " Safety alert pinned at the top."}
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          {pub.url && <Button variant="soft" size="sm" className="h-8" onClick={() => void openUrl(pub.url!)}><ExternalLink /> Open in Confluence</Button>}
          {pub.url ? (
            <Button variant="soft" size="sm" className="h-8" onClick={() => copy(pub.url!, "Link")}><Link /> Copy link</Button>
          ) : (
            <Button variant="soft" size="sm" className="h-8" onClick={() => copy(pub.text, "Handover")}><Copy /> Copy as text</Button>
          )}
        </div>
      </div>
      <div className="grid grid-cols-[1fr_320px] items-start gap-6">
        <HandoverDoc doc={pub.draft} shown={pub.draft.sections.length} more={false} state="published" reviewer={pub.publishedByName} crumb={pub.title.replace(/^Handover · /, "")} />
        <Card className="sticky top-[152px] gap-4 p-6">
          <div className="flex items-center justify-between">
            <b className="tracking-[-0.02em]">Day team</b>
            {r && <Badge variant="ok">{r.read} of {r.total} read</Badge>}
          </div>
          <Separator />
          {(r?.receipts ?? []).map((x) => (
            <div key={x.who + x.name} className="flex items-center gap-3 text-[13.5px]">
              <NurseAvatar id={x.who} />
              <div className="font-semibold">{x.name}</div>
              <span className={cn("ml-auto font-mono text-xs", x.tone === "ok" && "text-brand", x.tone === "neutral" && "text-text-2", x.tone === "none" && "text-faint")}>{x.status}</span>
            </div>
          ))}
          <div className="grid gap-3 rounded-[14px] border border-dashed border-line-strong bg-s2 p-5 text-center">
            <p className="text-[13px] text-muted-foreground">Taking over this shift?</p>
            {mine ? (
              <Badge variant="ok" className="h-8 justify-self-center px-3.5"><Check strokeWidth={2.6} />You've taken over</Badge>
            ) : (
              <Button
                variant="brand"
                size="lg"
                disabled={ack.isPending}
                onClick={() => ack.mutate(undefined, { onSuccess: () => toast.success("Handover acknowledged", { description: pub.pageId ? "Logged on the Confluence page" : "Logged in SafeShift" }) })}
              >
                <HandHeart /> I've read the handover
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><History className="size-4" /> Next handover: {nextHandover}</div>
        </Card>
      </div>
    </>
  )
}
