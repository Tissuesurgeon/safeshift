import { useRef, useState } from "react"
import { Clock, LifeBuoy, MapPin, PersonStanding, Pill, Radar, Send, Sparkles, X } from "lucide-react"
import { BedChip } from "@/components/common/BedChip"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { harmLevels, incidentPrefill, incidentTypes, notes, nurses } from "@/data/sample"
import { sendReport } from "@/lib/actions"
import { cn } from "@/lib/utils"
import { flow, useFlow } from "@/store/flow"

function AiTag() {
  return <span className="rounded bg-brand-soft px-1.5 font-mono text-[10.5px] font-medium text-brand">AI</span>
}

const field =
  "h-[42px] rounded-[10px] border-line-strong bg-field text-sm shadow-none dark:bg-field focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand-soft"

/** Step 3 — one-tap incident report, pre-filled by the agent. Slides over the notes screen. */
export function IncidentSheet() {
  const noteId = useFlow((s) => s.sheetNoteId)
  // Remember the last note so the sheet keeps its content while it slides out
  const [lastId, setLastId] = useState(noteId ?? 1)
  if (noteId != null && noteId !== lastId) setLastId(noteId)
  const id = noteId ?? lastId
  const note = notes.find((n) => n.id === id) ?? notes[0]
  const pre = incidentPrefill[note.id] ?? incidentPrefill[1]
  const isMed = note.flag?.kind === "med"
  const KindIcon = isMed ? Pill : PersonStanding
  const whatRef = useRef<HTMLTextAreaElement>(null)

  return (
    <Sheet open={noteId != null} onOpenChange={(o) => !o && flow.closeSheet()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="inset-y-3! right-3! h-auto! w-[520px]! max-w-[calc(100vw-24px)]! gap-0 overflow-hidden rounded-[20px] border border-line-strong bg-s1 p-0 shadow-float data-[side=right]:sm:max-w-none"
        key={note.id}
        onOpenAutoFocus={(e) => {
          // Land on the AI-written text so the nurse can check it straight away
          e.preventDefault()
          whatRef.current?.focus({ preventScroll: true })
        }}
      >
        <SheetHeader className="flex-row items-start gap-3 border-b bg-linear-to-b from-crit/10 to-transparent px-6 py-5">
          <span className="grid size-10 flex-none place-items-center rounded-xl bg-crit-soft text-crit"><KindIcon className="size-5" /></span>
          <div className="min-w-0">
            <SheetTitle className="text-lg font-semibold tracking-[-0.03em]">Report incident</SheetTitle>
            <SheetDescription className="text-[13px]">Filled in from {nurses[note.by].name}'s note at {note.time}. Check and send.</SheetDescription>
          </div>
          <SheetClose asChild>
            <Button variant="ghost" size="icon-lg" className="ml-auto rounded-[10px]" aria-label="Close"><X /></Button>
          </SheetClose>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1">
          <div className="grid gap-5 px-6 py-5">
            <div className="ss-agent-wash flex items-center gap-2.5 rounded-[10px] border border-brand/20 px-3 py-2.5 text-[13px] text-text-2">
              <Sparkles className="size-4 flex-none text-brand" />
              <span>The agent filled in <b className="text-foreground">7 of 9 fields</b>. Anything marked <span className="font-mono text-brand">AI</span> came from the note.</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="inc-type" className="text-[12.5px] text-text-2">Type <AiTag /></Label>
                <Select defaultValue={note.flag?.type ?? incidentTypes[0]}>
                  <SelectTrigger id="inc-type" className={cn(field, "w-full justify-start px-3 data-[size=default]:h-[42px] [&>svg:last-child]:ml-auto")}>
                    <span className="size-2 rotate-45 rounded-[2px] bg-crit" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {incidentTypes.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label className="text-[12.5px] text-text-2">Patient <AiTag /></Label>
                <div className={cn(field, "flex items-center gap-2 border px-3")}>
                  <BedChip bed={note.bed} /> {note.initials}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="inc-when" className="text-[12.5px] text-text-2">When <AiTag /></Label>
                <div className="relative">
                  <Clock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input id="inc-when" defaultValue={pre.when} className={cn(field, "pl-9 font-mono")} />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="inc-where" className="text-[12.5px] text-text-2">Where <AiTag /></Label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input id="inc-where" defaultValue={pre.where} className={cn(field, "pl-9")} />
                </div>
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="inc-what" className="text-[12.5px] text-text-2">What happened <AiTag /></Label>
              <Textarea ref={whatRef} id="inc-what" defaultValue={pre.what} rows={4} className={cn(field, "h-auto min-h-24 resize-none border-brand py-2.5 leading-relaxed ring-4 ring-brand-soft")} />
            </div>

            <div className="grid gap-2">
              <Label className="text-[12.5px] text-text-2">Harm level</Label>
              <ToggleGroup type="single" defaultValue={pre.harm} spacing={2} className="grid w-full grid-cols-4" aria-label="Harm level">
                {harmLevels.map((h) => (
                  <ToggleGroupItem
                    key={h.value}
                    value={h.value}
                    className="h-14! flex-col gap-0.5 rounded-[10px]! border border-line-strong bg-field text-[13px] font-semibold hover:border-faint hover:bg-field data-[state=on]:border-med data-[state=on]:bg-med-soft data-[state=on]:text-med data-[state=on]:ring-3 data-[state=on]:ring-med-soft"
                  >
                    {h.label}
                    <small className="text-[10.5px] font-medium text-muted-foreground">{h.hint}</small>
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>

            <div className="grid gap-2">
              <Label className="text-[12.5px] text-text-2">Already done <AiTag /></Label>
              <div className="grid gap-2">
                {pre.done.map((d, i) => (
                  <Label
                    key={d.label}
                    htmlFor={`done-${i}`}
                    className="flex items-center gap-2.5 rounded-[10px] border bg-field px-3 py-2.5 text-[13.5px] font-normal text-text-2"
                  >
                    <Checkbox id={`done-${i}`} defaultChecked={d.checked} className="size-[18px] rounded-md border-faint data-checked:border-brand data-checked:bg-brand data-checked:text-brand-ink" />
                    {d.label}
                  </Label>
                ))}
              </div>
            </div>

            {pre.pattern && (
              <div className="flex gap-3 rounded-xl border border-crit/30 bg-crit-soft p-3.5 text-[13px] text-text-2">
                <Radar className="mt-0.5 size-4 flex-none text-crit" />
                <div><b className="text-foreground">{pre.pattern.split(". ")[0]}.</b> {pre.pattern.split(". ").slice(1).join(". ")}</div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 text-[13.5px]">
              <Label htmlFor="anon" className="block font-normal">
                Send without my name
                <small className="block text-xs text-muted-foreground">Your hospital allows anonymous reports</small>
              </Label>
              <Switch id="anon" className="data-checked:bg-brand" />
            </div>
          </div>
        </ScrollArea>

        <SheetFooter className="mt-0 flex-row items-center gap-3 border-t bg-s1 px-6 py-4">
          <span className="flex items-center gap-2 text-xs whitespace-nowrap text-muted-foreground"><LifeBuoy className="size-3.5" /> Jira Service Management · Incidents</span>
          <div className="ml-auto flex gap-2">
            <SheetClose asChild><Button variant="soft" size="lg">Cancel</Button></SheetClose>
            <Button variant="brand" size="lg" onClick={() => sendReport(note.id)}><Send /> Send report</Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
