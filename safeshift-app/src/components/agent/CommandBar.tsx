import { useState } from "react"
import { Command as CommandPrimitive } from "cmdk"
import { ArrowDown, ArrowUp, CornerDownLeft, FileText, ChartLine, MessageCircleQuestionMark, ScanSearch, Sparkles, Zap } from "lucide-react"
import { Orb } from "@/components/common/Orb"
import { RichText } from "@/components/common/RichText"
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList, CommandSeparator, CommandShortcut } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Kbd } from "@/components/ui/kbd"
import { askSuggestions, commandAnswer } from "@/data/sample"
import { flow, useFlow } from "@/store/flow"

const itemCls =
  "gap-3 rounded-[10px]! px-3 py-2.5 text-sm text-text-2 data-selected:bg-s2 data-selected:text-foreground data-selected:shadow-[inset_0_0_0_1px_var(--line-strong)] [&_.ic]:data-selected:bg-brand-soft [&_.ic]:data-selected:text-brand"

function Ic({ children }: { children: React.ReactNode }) {
  return <span className="ic grid size-[30px] flex-none place-items-center rounded-lg bg-s3 text-text-2 [&_svg]:size-4">{children}</span>
}

/** Ask SafeShift — Ctrl/⌘K command bar (shadcn Command inside a Dialog). */
export function CommandBar() {
  const open = useFlow((s) => s.cmdOpen)
  const session = useFlow((s) => s.cmdSession)
  return (
    <Dialog open={open} onOpenChange={(o) => flow.setCmd(o)}>
      <CommandBody key={session} />
    </Dialog>
  )
}

/** Re-keyed each time the bar opens, so the query resets. */
function CommandBody() {
  const withAnswer = useFlow((s) => s.cmdWithAnswer)
  const [q, setQ] = useState(withAnswer ? commandAnswer.question : "")
  const showAnswer = q.trim().toLowerCase() === commandAnswer.question.toLowerCase()
  const run = (fn: () => void) => { flow.setCmd(false); setTimeout(fn, 60) }

  return (
      <DialogContent
        showCloseButton={false}
        className="top-[12vh] w-[680px] max-w-[calc(100vw-32px)]! translate-y-0 gap-0 overflow-hidden rounded-[18px] border border-line-strong bg-s1 p-0 shadow-[var(--shadow-float),0_0_0_1px_color-mix(in_srgb,var(--brand)_8%,transparent),0_0_80px_-20px_var(--brand-glow)] sm:max-w-[680px]"
      >
        <DialogTitle className="sr-only">Ask SafeShift</DialogTitle>
        <DialogDescription className="sr-only">Ask the agent about Ward B or jump to an action</DialogDescription>
        <Command shouldFilter={!showAnswer} className="rounded-none! bg-s1 p-0" loop>
          <div className="flex items-center gap-3 border-b px-5 py-[18px]">
            <Sparkles className="size-5 text-brand" />
            <CommandPrimitive.Input
              value={q}
              onValueChange={setQ}
              autoFocus
              placeholder="Ask SafeShift or jump to…"
              className="flex-1 bg-transparent text-[17px] tracking-[-0.02em] outline-none placeholder:text-faint"
            />
            <Kbd className="border border-line-strong bg-s2 font-mono">esc</Kbd>
          </div>
          <CommandList className="max-h-[420px] p-2">
            {showAnswer && (
              <div className="ss-agent-wash mx-2 mt-1 mb-2 rounded-xl border border-brand/20 p-4 text-sm leading-relaxed text-text-2">
                <RichText text={commandAnswer.answer} />
                <div className="mt-3 flex flex-wrap gap-2">
                  {commandAnswer.sources.map((s, i) => (
                    <span key={s} className="inline-flex items-center gap-1 rounded bg-s3 px-1.5 py-px font-mono text-[10.5px] text-muted-foreground">
                      {i === 0 && <FileText className="size-[11px]" />}{s}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">Press Enter to ask the agent.</CommandEmpty>
            <CommandGroup heading="Actions" className="**:[[cmdk-group-heading]]:font-mono **:[[cmdk-group-heading]]:text-[11px] **:[[cmdk-group-heading]]:tracking-[0.06em] **:[[cmdk-group-heading]]:uppercase">
              <CommandItem value="Write handover" onSelect={() => run(() => flow.go("handover"))} className={itemCls}>
                <Ic><Sparkles /></Ic>
                <div>Write handover<div className="text-[12.5px] text-muted-foreground">Turn tonight's notes into a Confluence page</div></div>
                <CommandShortcut><Kbd className="border border-line-strong bg-s2 font-mono">H</Kbd></CommandShortcut>
              </CommandItem>
              <CommandItem value="Report an incident" onSelect={() => run(() => { flow.go("notes"); setTimeout(() => flow.openSheet(1), 120) })} className={itemCls}>
                <Ic><Zap /></Ic>
                <div>Report an incident<div className="text-[12.5px] text-muted-foreground">Fall, medicine error or near miss</div></div>
                <CommandShortcut><Kbd className="border border-line-strong bg-s2 font-mono">I</Kbd></CommandShortcut>
              </CommandItem>
              <CommandItem value="Review flagged notes" onSelect={() => run(() => flow.go("notes"))} className={itemCls}>
                <Ic><ScanSearch /></Ic>
                <div>Review flagged notes</div>
                <CommandShortcut><Kbd className="border border-line-strong bg-s2 font-mono">R</Kbd></CommandShortcut>
              </CommandItem>
              <CommandItem value="Open safety lead view trends" onSelect={() => run(() => flow.go("lead"))} className={itemCls}>
                <Ic><ChartLine /></Ic>
                <div>Open safety lead view</div>
              </CommandItem>
            </CommandGroup>
            <CommandSeparator className="mx-2 my-1" />
            <CommandGroup heading="Ask" className="**:[[cmdk-group-heading]]:font-mono **:[[cmdk-group-heading]]:text-[11px] **:[[cmdk-group-heading]]:tracking-[0.06em] **:[[cmdk-group-heading]]:uppercase">
              {[commandAnswer.question, ...askSuggestions].filter((s) => s !== q).map((s) => (
                <CommandItem key={s} value={s} onSelect={() => setQ(s)} className={itemCls}>
                  <Ic><MessageCircleQuestionMark /></Ic>
                  <div>{s}</div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        <div className="flex items-center gap-4 border-t bg-field px-4 py-2.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><Kbd className="border border-line-strong bg-s2"><ArrowUp /></Kbd><Kbd className="border border-line-strong bg-s2"><ArrowDown /></Kbd> move</span>
          <span className="flex items-center gap-1.5"><Kbd className="border border-line-strong bg-s2"><CornerDownLeft /></Kbd> open</span>
          <span className="ml-auto flex items-center gap-1.5"><Orb size={14} flat /> Rovo agent · answers from Ward B notes only</span>
        </div>
      </DialogContent>
  )
}
