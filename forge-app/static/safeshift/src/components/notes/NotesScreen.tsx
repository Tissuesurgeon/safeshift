import { useState } from "react"
import { Clock, NotebookPen, Plus, ScanSearch, User } from "lucide-react"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { MiniOrb } from "@/components/common/Orb"
import { PageHead } from "@/components/common/PageHead"
import { EmptyState, ErrorCard, SkeletonCard } from "@/components/common/States"
import { AvatarGroup } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useScanNotes } from "@/api/hooks"
import { useBundle } from "@/api/useBundle"
import { AddNoteDialog } from "./AddNoteDialog"
import { NoteCard } from "./NoteCard"
import { ReadinessChecklist } from "./ReadinessChecklist"

const chip =
  "h-8! rounded-full! border border-border bg-s1 px-3 text-[13px] text-text-2 hover:border-line-strong hover:bg-s1 hover:text-foreground data-[state=on]:border-transparent data-[state=on]:bg-foreground data-[state=on]:text-background"

const sortKey = (t: string, night: boolean) => {
  const [h, m] = t.split(":").map(Number)
  const start = night ? 19 * 60 : 7 * 60
  return (h * 60 + m - start + 1440) % 1440
}

/** Step 2 — Review notes with agent flags */
export function NotesScreen() {
  const { data, ward, isPending, error, refetch } = useBundle()
  const scan = useScanNotes(ward)
  const [view, setView] = useState<"flagged" | "all">("flagged")
  const [extra, setExtra] = useState<string[]>([])
  const [adding, setAdding] = useState(false)

  if (error && !data) return <ErrorCard error={error} onRetry={() => void refetch()} title="Couldn't load the notes" />

  const notes = data?.notes ?? []
  const patients = data?.patients ?? []
  const me = data?.me
  const night = data?.header.shift !== "Day shift"
  const nowKey = sortKey(data?.header.now ?? "00:00", night)
  const left = data?.header.flagsLeft ?? 0
  const flaggedCount = notes.filter((n) => n.flag).length
  const authors = Array.from(new Set(notes.map((n) => n.by))).slice(0, 6)

  const list = [...notes.filter((n) => n.flag), ...notes.filter((n) => !n.flag)]
    .filter((n) => (view === "flagged" ? !!n.flag : true))
    .filter((n) => (extra.includes("mine") ? patients.some((p) => p.bed === n.bed && p.nurse === me?.initials) || n.by === me?.initials : true))
    .filter((n) => (extra.includes("recent") ? sortKey(n.time, night) >= nowKey - 360 : true))

  return (
    <>
      <PageHead
        eyebrow="Step 2 of 4"
        title={night ? "Review tonight's notes" : "Review today's notes"}
        sub="The agent read every note and highlighted anything that sounds like an incident. You decide."
        right={
          <div className="flex items-center gap-3">
            <AvatarGroup>
              {authors.map((id) => <NurseAvatar key={id} id={id} />)}
            </AvatarGroup>
            <Button variant="soft" size="lg" onClick={() => scan.mutate()} disabled={scan.isPending || !notes.length}>
              {scan.isPending ? <span className="ss-spinner size-4 rounded-full" /> : <MiniOrb size={16} />} Re-scan notes
            </Button>
            <Button variant="brand" size="lg" onClick={() => setAdding(true)} disabled={!data}>
              <Plus /> New note
            </Button>
          </div>
        }
      />
      <div className="grid grid-cols-[1fr_340px] items-start gap-6">
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as "flagged" | "all")} aria-label="Which notes">
              <ToggleGroupItem value="flagged" className={chip}>Flagged <span className="font-mono text-[11px] opacity-70">{left || flaggedCount}</span></ToggleGroupItem>
              <ToggleGroupItem value="all" className={chip}>All notes <span className="font-mono text-[11px] opacity-70">{notes.length}</span></ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup type="multiple" value={extra} onValueChange={setExtra} aria-label="Filters">
              <ToggleGroupItem value="mine" className={chip}><User /> My patients</ToggleGroupItem>
              <ToggleGroupItem value="recent" className={chip}><Clock /> Last 6 hours</ToggleGroupItem>
            </ToggleGroup>
            {data?.detection === "rules" && (
              <span className="ml-auto text-xs text-muted-foreground">Checked with SafeShift rules (AI unavailable)</span>
            )}
          </div>
          <div className="grid gap-3">
            {isPending && Array.from({ length: 3 }, (_, i) => <SkeletonCard key={i} lines={3} />)}
            {!isPending && list.length === 0 && (
              <EmptyState
                icon={view === "flagged" ? <ScanSearch /> : <NotebookPen />}
                title={view === "flagged" ? "No notes flagged" : "No notes on this shift yet"}
                body={view === "flagged" ? "Nothing in this shift's notes sounds like an incident. Switch to All notes to read them." : "Add the first note with New note."}
              />
            )}
            {list.map((n, i) => (
              <NoteCard key={n.key} note={n} index={i} />
            ))}
          </div>
        </div>
        <ReadinessChecklist />
      </div>
      {data && <AddNoteDialog open={adding} onOpenChange={setAdding} />}
    </>
  )
}
