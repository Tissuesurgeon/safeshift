import { useState } from "react"
import { NotebookPen, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { errorHint, errorText, useAddNote } from "@/api/hooks"
import { useBundle } from "@/api/useBundle"
import { toast } from "sonner"

/** New shift note → a Jira issue with the safeshift property. Beds + initials only. */
export function AddNoteDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data, ward } = useBundle()
  const add = useAddNote(ward)
  const patients = data?.patients ?? []
  const [bed, setBed] = useState("")
  const [time, setTime] = useState(data?.header.now ?? "")
  const [text, setText] = useState("")
  const p = patients.find((x) => x.bed === bed)

  const submit = () => {
    if (!p) return
    add.mutate(
      { bed: p.bed, initials: p.initials, text, time: time || undefined },
      {
        onSuccess: (n) => {
          toast.success(`Note ${n.key} added`, { description: n.flag ? `${n.flag.label} — check it on this screen` : `Bed ${n.bed} · ${n.time}` })
          setText("")
          setBed("")
          onOpenChange(false)
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) add.reset(); onOpenChange(o) }}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><NotebookPen className="size-4 text-brand" /> New shift note</DialogTitle>
          <DialogDescription>Saved as a Jira issue in the ward project. SafeShift checks it for possible incidents.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="note-bed">Bed</Label>
            <Select value={bed} onValueChange={setBed}>
              <SelectTrigger id="note-bed" className="w-full">
                <SelectValue placeholder="Pick a bed" />
              </SelectTrigger>
              <SelectContent position="popper">
                {patients.map((x) => (
                  <SelectItem key={x.key} value={x.bed}>
                    Bed {x.bed} · {x.initials}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="note-time">Time</Label>
            <Input id="note-time" value={time} onChange={(e) => setTime(e.target.value)} placeholder="02:14" className="font-mono" />
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="note-text">Note</Label>
          <Textarea
            id="note-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder="What happened, what you did, what's next."
          />
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-brand" /> Beds and initials only — no names or dates of birth.
          </p>
        </div>
        {add.error && (
          <p role="alert" className="rounded-lg border border-crit/30 bg-crit-soft px-3 py-2 text-[13px] text-crit">
            {errorText(add.error)} {errorHint(add.error) && <span className="text-text-2">{errorHint(add.error)}</span>}
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="brand" onClick={submit} disabled={!p || text.trim().length < 3 || add.isPending}>
            {add.isPending ? "Saving…" : "Add note"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
