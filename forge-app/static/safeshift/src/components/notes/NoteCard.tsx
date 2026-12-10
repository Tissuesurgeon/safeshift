import { Check, CircleCheck, OctagonAlert, TriangleAlert, Undo2, Zap } from "lucide-react"
import { BedChip } from "@/components/common/BedChip"
import { MiniOrb } from "@/components/common/Orb"
import { NurseAvatar, useStaff } from "@/components/common/NurseAvatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { NoteDTO } from "@/shared/types"
import { useDismissFlag } from "@/api/hooks"
import { useBundle } from "@/api/useBundle"
import { openIssue } from "@/lib/nav"
import { cn } from "@/lib/utils"
import { flow } from "@/store/flow"

function Highlighted({ note }: { note: NoteDTO }) {
  const parts = note.text.split(/(\{[^}]+\})/g)
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("{") ? (
          <mark key={i} className={cn("ss-hl", note.flag?.kind === "near" && "near")}>{p.slice(1, -1)}</mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  )
}

function KindBadge({ note }: { note: NoteDTO }) {
  if (!note.flag || note.flag.status === "dismissed") return <Badge variant="ok"><Check strokeWidth={2.6} />No issues</Badge>
  if (note.flag.kind === "near") return <Badge variant="high"><TriangleAlert strokeWidth={2.6} />Near miss</Badge>
  return <Badge variant="critical"><OctagonAlert strokeWidth={2.6} />{note.flag.kind === "fall" ? "Fall" : "Medication"}</Badge>
}

export function NoteCard({ note, index }: { note: NoteDTO; index: number }) {
  const f = note.flag
  const { ward } = useBundle()
  const dismiss = useDismissFlag(ward)
  const author = useStaff(note.by)
  const reported = f?.status === "reported"
  const dismissed = f?.status === "dismissed"
  return (
    <Card
      className={cn(
        "ss-fade-up gap-0 px-6 py-5 transition-[border-color,opacity] hover:border-line-strong",
        f && !reported && !dismissed && (f.kind === "near" ? "border-high/30" : "border-crit/30"),
        reported && "border-brand/30 opacity-75",
        dismissed && "opacity-45",
      )}
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <div className="mb-3 flex items-center gap-3">
        <NurseAvatar id={note.by} />
        <div>
          <div className="text-[13.5px] font-semibold">{author.name}</div>
          <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
            <span className="font-mono">{note.time}</span>
            <span className="size-[3px] rounded-full bg-faint" />
            <BedChip bed={note.bed} />
            <span>{note.initials}</span>
          </div>
        </div>
        <div className="ml-auto"><KindBadge note={note} /></div>
      </div>
      <p className="text-[15px] leading-relaxed tracking-[-0.01em]"><Highlighted note={note} /></p>

      {f && reported && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-brand/30 bg-brand-soft py-2.5 pr-3 pl-4 text-[13px] text-brand">
          <CircleCheck className="size-4" />
          <span><b className="font-semibold">Reported</b> · {f.type}{f.incidentKey ? ` · ${f.incidentKey}` : ""}</span>
          {f.incidentKey && (
            <Button variant="soft" size="sm" className="ml-auto" onClick={() => void openIssue(f.incidentKey!)}>View in Jira</Button>
          )}
        </div>
      )}
      {f && dismissed && !reported && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border bg-s2 py-2.5 pr-3 pl-4 text-[13px] text-muted-foreground">
          Marked as not an incident
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => dismiss.restore(note.key)}><Undo2 /> Undo</Button>
        </div>
      )}
      {f && !reported && !dismissed && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border bg-s2 py-2.5 pr-3 pl-4">
          <span className="flex min-w-0 items-center gap-2 text-[13px] text-text-2">
            <MiniOrb />
            <span className="truncate"><b className="font-semibold text-foreground">{f.label}</b><span className="hidden 2xl:inline"> — sounds like a reportable incident</span></span>
          </span>
          <span className="font-mono text-[11.5px] whitespace-nowrap text-muted-foreground" title={f.source === "llm" ? "Flagged by the SafeShift agent" : "Flagged by SafeShift rules"}>{f.confidence}% sure</span>
          <div className="ml-auto flex gap-2">
            <Button variant="soft" size="sm" className="h-8 px-3" onClick={() => dismiss.mutate(note.key)} disabled={dismiss.isPending}>Not an incident</Button>
            <Button variant={f.kind === "near" ? "soft" : "danger"} size="sm" className="h-8 px-3" onClick={() => flow.openSheet(note.key)}>
              <Zap /> Report in one tap
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
