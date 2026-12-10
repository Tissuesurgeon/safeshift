import { BookOpenCheck, Copy, FileStack, RefreshCw, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { ErrorCard, SkeletonCard } from "@/components/common/States"
import { AvatarGroup } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { usePatterns, useLearning, useRegenerateLearning, useShareLearning } from "@/api/hooks"
import { openUrl } from "@/lib/nav"
import type { LearningSummaryDTO } from "@/shared/types"

const markdown = (l: LearningSummaryDTO) =>
  [`# ${l.title}`, "", `_${l.label}_`, "", l.body, "", ...l.actions.map((a, i) => `${i + 1}. ${a}`), "", `Based on ${l.basedOn}.`].join("\n")

/** Agent-drafted monthly learning summary for the quality team. */
export function LearningSummary() {
  const q = useLearning()
  const lead = !!usePatterns().data?.isSafetyLead
  const regen = useRegenerateLearning()
  const share = useShareLearning()
  if (q.isPending) return <div id="lead-learning"><SkeletonCard lines={6} /></div>
  if (q.error) return <div id="lead-learning"><ErrorCard error={q.error} onRetry={() => void q.refetch()} /></div>
  const L = q.data
  const copy = () =>
    void navigator.clipboard?.writeText(markdown(L)).then(
      () => toast.success("Copied as Markdown", { description: "Paste it into an email, Slack or a Confluence page" }),
      () => toast.error("Couldn't copy", { description: "Your browser blocked the clipboard." }),
    )
  return (
    <Card id="lead-learning" className="grid grid-cols-[1fr_300px] gap-0 py-0">
      <div className="px-8 py-7">
        <Badge variant={L.source === "llm" ? "agent" : "neutral"}>{L.source === "llm" && <Sparkles />}{L.label}</Badge>
        <h3 className="mt-3 mb-2 text-[22px] font-semibold tracking-[-0.035em]">{L.title}</h3>
        <p className="mb-3 max-w-[70ch] text-[14.5px] leading-relaxed text-text-2">{L.body}</p>
        <ol className="list-decimal pl-5 text-sm leading-[1.8]">
          {L.actions.map((a) => <li key={a}>{a}</li>)}
        </ol>
      </div>
      <div className="grid content-start gap-4 border-l bg-s2 px-6 py-7">
        <div>
          <div className="text-xs text-muted-foreground">Based on</div>
          <div className="mt-1 flex items-center gap-2 text-[13.5px] font-medium"><FileStack className="size-4" />{L.basedOn}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Share with</div>
          <div className="mt-1 flex items-center gap-2 text-[13.5px] font-medium">
            <AvatarGroup className="-space-x-1.5">{L.shareWith.map((id) => <NurseAvatar key={id} id={id} size="sm" />)}</AvatarGroup>
            All ward nurses
          </div>
        </div>
        {lead && (
          <Button
            variant="brand"
            size="lg"
            className="w-full"
            disabled={share.isPending}
            onClick={() =>
              share.mutate(undefined, {
                onSuccess: (r) => {
                  void navigator.clipboard?.writeText(r.markdown).catch(() => undefined)
                  toast.success(r.url ? "Learning summary published" : "Copied as Markdown", {
                    description: r.url ? "Confluence page created · Markdown copied too" : "Confluence isn't connected, so it's on your clipboard",
                    ...(r.url ? { action: { label: "Open", onClick: () => void openUrl(r.url!) } } : {}),
                  })
                },
              })
            }
          >
            <BookOpenCheck /> {share.isPending ? "Publishing…" : "Publish to Confluence"}
          </Button>
        )}
        <Button variant="soft" size="lg" className="w-full" onClick={copy}><Copy /> Copy as Markdown</Button>
        {lead && (
          <Button variant="ghost" size="sm" className="w-full" disabled={regen.isPending} onClick={() => regen.mutate()}>
            <RefreshCw className={regen.isPending ? "animate-spin" : undefined} /> Regenerate draft
          </Button>
        )}
      </div>
    </Card>
  )
}
