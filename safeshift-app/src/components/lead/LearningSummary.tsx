import { BookOpenCheck, FileStack, Pencil, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { AvatarGroup } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { learningSummary as L } from "@/data/sample"

/** Agent-drafted monthly learning summary for the quality team. */
export function LearningSummary() {
  return (
    <Card id="lead-learning" className="grid grid-cols-[1fr_300px] gap-0 py-0">
      <div className="px-8 py-7">
        <Badge variant="agent"><Sparkles />{L.label}</Badge>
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
        <Button variant="brand" size="lg" className="w-full" onClick={() => toast.success("Learning summary published", { description: "Confluence · Quality & Safety space" })}>
          <BookOpenCheck /> Publish to Confluence
        </Button>
        <Button variant="soft" size="lg" className="w-full"><Pencil /> Edit draft</Button>
      </div>
    </Card>
  )
}
