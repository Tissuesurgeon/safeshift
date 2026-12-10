import { Check, CircleCheck, OctagonAlert, TriangleAlert, Undo2, Zap } from "lucide-react"
import { BedChip } from "@/components/common/BedChip"
import { MiniOrb } from "@/components/common/Orb"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { nurses } from "@/data/sample"
import type { ShiftNote } from "@/data/types"
import { dismissFlag, incidentKey } from "@/lib/actions"
import { cn } from "@/lib/utils"
import { flow } from "@/store/flow"

function Highlighted({ note }: { note: ShiftNote }) {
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

function KindBadge({ note }: { note: ShiftNote }) {
  if (!note.flag) return <Badge variant="ok"><Check strokeWidth={2.6} />No issues</Badge>
  if (note.flag.kind === "near") return <Badge variant="high"><TriangleAlert strokeWidth={2.6} />Near miss</Badge>
  return <Badge variant="critical"><OctagonAlert strokeWidth={2.6} />{note.flag.kind === "fall" ? "Fall" : "Medication"}</Badge>
}

export function NoteCard({ note, reported, dismissed, index }: { note: ShiftNote; reported: boolean; dismissed: boolean; index: number }) {
  const f = note.flag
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
          <div className="text-[13.5px] font-semibold">{nurses[note.by].name}</div>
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
          <span><b className="font-semibold">Reported</b> · {f.type} · {incidentKey(note.id)}</span>
          <Button variant="soft" size="sm" className="ml-auto">View in Jira</Button>
        </div>
      )}
      {f && dismissed && !reported && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border bg-s2 py-2.5 pr-3 pl-4 text-[13px] text-muted-foreground">
          Marked as not an incident
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => flow.undoDismiss(note.id)}><Undo2 /> Undo</Button>
        </div>
      )}
      {f && !reported && !dismissed && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border bg-s2 py-2.5 pr-3 pl-4">
          <span className="flex min-w-0 items-center gap-2 text-[13px] text-text-2">
            <MiniOrb />
            <span className="truncate"><b className="font-semibold text-foreground">{f.label}</b><span className="hidden 2xl:inline"> — sounds like a reportable incident</span></span>
          </span>
          <span className="font-mono text-[11.5px] whitespace-nowrap text-muted-foreground">{f.confidence}% sure</span>
          <div className="ml-auto flex gap-2">
            <Button variant="soft" size="sm" className="h-8 px-3" onClick={() => dismissFlag(note.id)}>Not an incident</Button>
            <Button variant={f.kind === "near" ? "soft" : "danger"} size="sm" className="h-8 px-3" onClick={() => flow.openSheet(note.id)}>
              <Zap /> Report in one tap
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
