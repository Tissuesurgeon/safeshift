import { useRef, useState } from "react"
import { Clock, LifeBuoy, MapPin, PersonStanding, Pill, Radar, Send, Sparkles, TriangleAlert, X } from "lucide-react"
import { toast } from "sonner"
import { BedChip } from "@/components/common/BedChip"
import { useStaff } from "@/components/common/NurseAvatar"
import { Skeleton } from "@/components/common/States"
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
import { errorHint, errorText, toastError, useCreateIncident, useIncidentPrefill } from "@/api/hooks"
import { useBundle } from "@/api/useBundle"
import { openIssue } from "@/lib/nav"
import { cn } from "@/lib/utils"
import type { Harm, IncidentPrefill } from "@/shared/types"
import { flow, useFlow } from "@/store/flow"

const INCIDENT_TYPES = [
  "Fall · unwitnessed", "Fall · witnessed", "Fall · risk", "Medication · late dose", "Medication · missed dose", "Medication · wrong dose",
  "Near miss · fall", "Near miss · medication", "Near miss", "Pressure ulcer", "Other",
]

const HARM_LEVELS: { value: Harm; label: string; hint: string }[] = [
  { value: "none", label: "None", hint: "no harm" },
  { value: "low", label: "Low", hint: "minor" },
  { value: "moderate", label: "Moderate", hint: "needs care" },
  { value: "severe", label: "Severe", hint: "lasting" },
]

function AiTag({ show = true }: { show?: boolean }) {
  if (!show) return null
  return <span className="rounded bg-brand-soft px-1.5 font-mono text-[10.5px] font-medium text-brand">AI</span>
}

const field =
  "h-[42px] rounded-[10px] border-line-strong bg-field text-sm shadow-none dark:bg-field focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand-soft"

/** Step 3 — one-tap incident report, pre-filled by the agent. Slides over the notes screen. */
export function IncidentSheet() {
  const noteId = useFlow((s) => s.sheetNoteId)
  // Remember the last note so the sheet keeps its content while it slides out
  const [lastId, setLastId] = useState<string | null>(noteId)
  if (noteId != null && noteId !== lastId) setLastId(noteId)
  const id = noteId ?? lastId
  const { data } = useBundle()
  const note = data?.notes.find((n) => n.key === id)
  const pre = useIncidentPrefill(noteId)
  const whatRef = useRef<HTMLTextAreaElement>(null)
  const isMed = note?.flag?.kind === "med"
  const KindIcon = isMed ? Pill : PersonStanding
  const author = useStaff(note?.by ?? "")

  return (
    <Sheet open={noteId != null} onOpenChange={(o) => !o && flow.closeSheet()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="inset-y-3! right-3! h-auto! w-[520px]! max-w-[calc(100vw-24px)]! gap-0 overflow-hidden rounded-[20px] border border-line-strong bg-s1 p-0 shadow-float data-[side=right]:sm:max-w-none"
        key={id ?? "none"}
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
            <SheetDescription className="text-[13px]">
              {note ? <>Filled in from {author.name}'s note at {note.time}. Check and send.</> : pre.data ? <>Filled in from note {pre.data.noteKey}. Check and send.</> : "Loading the note…"}
            </SheetDescription>
          </div>
          <SheetClose asChild>
            <Button variant="ghost" size="icon-lg" className="ml-auto rounded-[10px]" aria-label="Close"><X /></Button>
          </SheetClose>
        </SheetHeader>

        {pre.data && pre.data.noteKey === id ? (
          <IncidentForm key={pre.data.noteKey} pre={pre.data} whatRef={whatRef} />
        ) : pre.error ? (
          <div className="grid gap-3 px-6 py-6 text-[13.5px]">
            <div className="flex items-center gap-2 font-semibold"><TriangleAlert className="size-4 text-crit" /> Couldn't prepare the report</div>
            <p className="text-text-2">{errorText(pre.error)} {errorHint(pre.error)}</p>
            <Button variant="soft" size="sm" className="w-fit" onClick={() => void pre.refetch()}>Retry</Button>
          </div>
        ) : (
          <SheetSkeleton />
        )}
      </SheetContent>
    </Sheet>
  )
}

function SheetSkeleton() {
  return (
    <div className="grid gap-5 px-6 py-5" aria-busy="true" aria-label="The agent is filling in the report">
      <div className="ss-agent-wash flex items-center gap-2.5 rounded-[10px] border border-brand/20 px-3 py-2.5 text-[13px] text-text-2">
        <span className="ss-spinner size-4 rounded-full" /> The agent is filling in the report from the note…
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="grid grid-cols-2 gap-3">
          <Skeleton h={42} />
          <Skeleton h={42} />
        </div>
      ))}
      <Skeleton h={110} />
      <Skeleton h={56} />
    </div>
  )
}

function IncidentForm({ pre, whatRef }: { pre: IncidentPrefill; whatRef: React.RefObject<HTMLTextAreaElement | null> }) {
  const { data, ward } = useBundle()
  const create = useCreateIncident(ward)
  const ai = (f: string) => pre.aiFields.includes(f)
  const [type, setType] = useState(INCIDENT_TYPES.includes(pre.type) ? pre.type : pre.type || "Other")
  const [when, setWhen] = useState(pre.when)
  const [where, setWhere] = useState(pre.where)
  const [what, setWhat] = useState(pre.what)
  const [harm, setHarm] = useState<Harm>(pre.harm)
  const [done, setDone] = useState(pre.done)
  const [anonymous, setAnonymous] = useState(false)
  const types = INCIDENT_TYPES.includes(type) ? INCIDENT_TYPES : [type, ...INCIDENT_TYPES]
  const jsm = data?.incidentMode === "jsm"
  const aiCount = pre.aiFields.length

  const send = () =>
    create.mutate(
      { noteKey: pre.noteKey, type, incidentType: undefined, harm, what, when, where, done, anonymous },
      {
        onSuccess: (r) => {
          flow.closeSheet()
          toast.success(r.duplicate ? `Already reported as ${r.key}` : `Incident ${r.key} sent`, {
            description: r.note ?? (r.mode === "jsm" ? `Jira Service Management · linked to ${pre.noteKey}` : `Logged as a Jira issue · linked to ${pre.noteKey}`),
            action: { label: "View", onClick: () => void openIssue(r.key) },
          })
        },
        onError: toastError,
      },
    )

  return (
    <>
      <ScrollArea className="min-h-0 flex-1">
        <div className="grid gap-5 px-6 py-5">
          {pre.existingKey && (
            <div className="flex items-center gap-2.5 rounded-[10px] border border-brand/30 bg-brand-soft px-3 py-2.5 text-[13px] text-brand">
              Already reported as <b>{pre.existingKey}</b>. Sending again won't create a duplicate.
            </div>
          )}
          <div className="ss-agent-wash flex items-center gap-2.5 rounded-[10px] border border-brand/20 px-3 py-2.5 text-[13px] text-text-2">
            <Sparkles className="size-4 flex-none text-brand" />
            <span>
              {pre.source === "llm" ? "The agent" : "SafeShift"} filled in <b className="text-foreground">{aiCount} of 9 fields</b>. Anything marked <span className="font-mono text-brand">AI</span> came from the note.
              {pre.source === "rules" && <span className="text-muted-foreground"> (AI unavailable — filled in from rules)</span>}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="inc-type" className="text-[12.5px] text-text-2">Type <AiTag show={ai("type")} /></Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger id="inc-type" className={cn(field, "w-full justify-start px-3 data-[size=default]:h-[42px] [&>svg:last-child]:ml-auto")}>
                  <span className="size-2 rotate-45 rounded-[2px] bg-crit" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {types.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label className="text-[12.5px] text-text-2">Patient <AiTag show={ai("patient")} /></Label>
              <div className={cn(field, "flex items-center gap-2 border px-3")}>
                <BedChip bed={pre.bed} /> {pre.initials}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="inc-when" className="text-[12.5px] text-text-2">When <AiTag show={ai("when")} /></Label>
              <div className="relative">
                <Clock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="inc-when" value={when} onChange={(e) => setWhen(e.target.value)} className={cn(field, "pl-9 font-mono")} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="inc-where" className="text-[12.5px] text-text-2">Where <AiTag show={ai("where")} /></Label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="inc-where" value={where} onChange={(e) => setWhere(e.target.value)} className={cn(field, "pl-9")} />
              </div>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="inc-what" className="text-[12.5px] text-text-2">What happened <AiTag show={ai("what")} /></Label>
            <Textarea ref={whatRef} id="inc-what" value={what} onChange={(e) => setWhat(e.target.value)} rows={4} className={cn(field, "h-auto min-h-24 resize-none border-brand py-2.5 leading-relaxed ring-4 ring-brand-soft")} />
          </div>

          <div className="grid gap-2">
            <Label className="text-[12.5px] text-text-2">Harm level <AiTag show={ai("harm")} /></Label>
            <ToggleGroup type="single" value={harm} onValueChange={(v) => v && setHarm(v as Harm)} spacing={2} className="grid w-full grid-cols-4" aria-label="Harm level">
              {HARM_LEVELS.map((h) => (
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

          {done.length > 0 && (
            <div className="grid gap-2">
              <Label className="text-[12.5px] text-text-2">Already done <AiTag show={ai("done")} /></Label>
              <div className="grid gap-2">
                {done.map((d, i) => (
                  <Label
                    key={d.label}
                    htmlFor={`done-${i}`}
                    className="flex items-center gap-2.5 rounded-[10px] border bg-field px-3 py-2.5 text-[13.5px] font-normal text-text-2"
                  >
                    <Checkbox
                      id={`done-${i}`}
                      checked={d.checked}
                      onCheckedChange={(c) => setDone(done.map((x, k) => (k === i ? { ...x, checked: c === true } : x)))}
                      className="size-[18px] rounded-md border-faint data-checked:border-brand data-checked:bg-brand data-checked:text-brand-ink"
                    />
                    {d.label}
                  </Label>
                ))}
              </div>
            </div>
          )}

          {pre.patternWarning && (
            <div className="flex gap-3 rounded-xl border border-crit/30 bg-crit-soft p-3.5 text-[13px] text-text-2">
              <Radar className="mt-0.5 size-4 flex-none text-crit" />
              <div><b className="text-foreground">{pre.patternWarning.split(". ")[0]}.</b> {pre.patternWarning.split(". ").slice(1).join(". ")}</div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 text-[13.5px]">
            <Label htmlFor="anon" className="block font-normal">
              Send without my name
              <small className="block text-xs text-muted-foreground">Sent by the SafeShift app · your name isn't stored</small>
            </Label>
            <Switch id="anon" checked={anonymous} onCheckedChange={setAnonymous} className="data-checked:bg-brand" />
          </div>
        </div>
      </ScrollArea>

      <SheetFooter className="mt-0 flex-row items-center gap-3 border-t bg-s1 px-6 py-4">
        <span className="flex items-center gap-2 text-xs whitespace-nowrap text-muted-foreground">
          <LifeBuoy className="size-3.5" /> {jsm ? "Jira Service Management · Incidents" : "Jira · ward project"}
        </span>
        <div className="ml-auto flex gap-2">
          <SheetClose asChild><Button variant="soft" size="lg">Cancel</Button></SheetClose>
          <Button variant="brand" size="lg" onClick={send} disabled={create.isPending || what.trim().length < 5}>
            {create.isPending ? <span className="ss-spinner size-4 rounded-full" /> : <Send />} {create.isPending ? "Sending…" : "Send report"}
          </Button>
        </div>
      </SheetFooter>
    </>
  )
}
