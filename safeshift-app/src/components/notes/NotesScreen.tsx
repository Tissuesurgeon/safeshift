import { useState } from "react"
import { Clock, User } from "lucide-react"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { PageHead } from "@/components/common/PageHead"
import { AvatarGroup } from "@/components/ui/avatar"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { me, notes, patients } from "@/data/sample"
import type { NurseId } from "@/data/types"
import { flagsLeft } from "@/lib/actions"
import { useFlow } from "@/store/flow"
import { NoteCard } from "./NoteCard"
import { ReadinessChecklist } from "./ReadinessChecklist"

const chip =
  "h-8! rounded-full! border border-border bg-s1 px-3 text-[13px] text-text-2 hover:border-line-strong hover:bg-s1 hover:text-foreground data-[state=on]:border-transparent data-[state=on]:bg-foreground data-[state=on]:text-background"

/** Step 2 — Review notes with agent flags */
export function NotesScreen() {
  const reported = useFlow((s) => s.reported)
  const dismissed = useFlow((s) => s.dismissed)
  const [view, setView] = useState<"flagged" | "all">("flagged")
  const [extra, setExtra] = useState<string[]>([])
  const left = flagsLeft(reported, dismissed)

  const list = [...notes.filter((n) => n.flag), ...notes.filter((n) => !n.flag)]
    .filter((n) => (view === "flagged" ? !!n.flag : true))
    .filter((n) => (extra.includes("mine") ? patients.some((p) => p.bed === n.bed && p.nurse === me.id) : true))
    .filter((n) => (extra.includes("recent") ? n.time >= "00:18" : true))

  return (
    <>
      <PageHead
        eyebrow="Step 2 of 4"
        title="Review tonight's notes"
        sub="The agent read every note and highlighted anything that sounds like an incident. You decide."
        right={
          <AvatarGroup>
            {(["EA", "KO", "AM", "RF", "YB", "AD"] as NurseId[]).map((id) => <NurseAvatar key={id} id={id} />)}
          </AvatarGroup>
        }
      />
      <div className="grid grid-cols-[1fr_340px] items-start gap-6">
        <div>
          <div className="mb-4 flex gap-2">
            <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as "flagged" | "all")} aria-label="Which notes">
              <ToggleGroupItem value="flagged" className={chip}>Flagged <span className="font-mono text-[11px] opacity-70">{left}</span></ToggleGroupItem>
              <ToggleGroupItem value="all" className={chip}>All notes <span className="font-mono text-[11px] opacity-70">16</span></ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup type="multiple" value={extra} onValueChange={setExtra} aria-label="Filters">
              <ToggleGroupItem value="mine" className={chip}><User /> My patients</ToggleGroupItem>
              <ToggleGroupItem value="recent" className={chip}><Clock /> Last 6 hours</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="grid gap-3">
            {list.map((n, i) => (
              <NoteCard key={n.id} note={n} index={i} reported={reported.includes(n.id)} dismissed={dismissed.includes(n.id)} />
            ))}
          </div>
        </div>
        <ReadinessChecklist />
      </div>
    </>
  )
}
