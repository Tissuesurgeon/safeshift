import { useEffect, useRef, useState } from "react"
import { ArrowUp, Minus, Sparkles } from "lucide-react"
import { Orb } from "@/components/common/Orb"
import { RichText } from "@/components/common/RichText"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { chatChips, chatThread } from "@/data/sample"
import type { ChatMessage } from "@/data/types"
import { cn } from "@/lib/utils"
import { flow, useFlow } from "@/store/flow"

/** Floating "Ask SafeShift" button + chat panel (Rovo agent in Forge). */
export function AgentPanel() {
  const open = useFlow((s) => s.panelOpen)
  const [msgs, setMsgs] = useState<ChatMessage[]>(chatThread)
  const [draft, setDraft] = useState("")
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { if (open) end.current?.scrollIntoView({ block: "end" }) }, [open, msgs])

  const send = (text: string) => {
    if (!text.trim()) return
    setMsgs((m) => [...m, { from: "me", text }])
    setDraft("")
  }

  return (
    <>
      <Card
        role="dialog"
        aria-label="Ask SafeShift"
        aria-hidden={!open}
        className={cn(
          "fixed right-6 bottom-[92px] z-50 h-[560px] w-[380px] origin-bottom-right gap-0 rounded-[20px] border-line-strong bg-s1 py-0 shadow-float transition-all duration-300 ease-[cubic-bezier(.2,.9,.2,1)]",
          open ? "scale-100 opacity-100" : "pointer-events-none translate-y-3 scale-[.92] opacity-0",
        )}
      >
        <div className="flex items-center gap-3 border-b p-4">
          <Orb size={28} />
          <div>
            <b className="text-sm">Ask SafeShift</b>
            <small className="block text-xs text-muted-foreground">Knows tonight's Ward B notes</small>
          </div>
          <Button variant="ghost" size="icon-lg" className="ml-auto rounded-[10px]" aria-label="Minimise" onClick={() => flow.setPanel(false)}><Minus /></Button>
        </div>
        <ScrollArea className="min-h-0 flex-1">
          <div className="grid content-start gap-3 p-4">
            {msgs.map((m, i) => (
              <div
                key={i}
                className={cn(
                  "max-w-[88%] rounded-[14px] px-3.5 py-2.5 text-[13.5px] leading-relaxed",
                  m.from === "me" ? "justify-self-end rounded-br-sm bg-brand font-medium text-brand-ink" : "rounded-bl-sm border bg-s2 text-text-2",
                )}
              >
                <RichText text={m.text} />
              </div>
            ))}
            <div className="ss-typing inline-flex w-fit gap-1 rounded-[14px] border bg-s2 px-3.5 py-3" aria-label="Agent is typing"><i /><i /><i /></div>
            <div ref={end} />
          </div>
        </ScrollArea>
        <div className="flex flex-wrap gap-1.5 px-4 pb-3">
          {chatChips.map((c) => (
            <Button key={c} variant="outline" size="xs" onClick={() => send(c)} className="h-auto rounded-full border-line-strong bg-transparent px-2.5 py-1 text-xs font-normal text-text-2 hover:border-brand hover:text-foreground dark:bg-transparent">
              {c}
            </Button>
          ))}
        </div>
        <form className="border-t p-3" onSubmit={(e) => { e.preventDefault(); send(draft) }}>
          <div className="relative">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask anything…"
              aria-label="Message the agent"
              className="h-[42px] rounded-[10px] border-line-strong bg-field pr-20 shadow-none dark:bg-field focus-visible:border-brand focus-visible:ring-brand-soft"
            />
            <span className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1.5">
              <Kbd className="border border-line-strong bg-s2 font-mono">Ctrl K</Kbd>
              <button type="submit" aria-label="Send" className="grid size-6 place-items-center rounded-md text-brand hover:bg-brand-soft"><ArrowUp className="size-4" /></button>
            </span>
          </div>
        </form>
      </Card>

      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => flow.setPanel(!open)}
            aria-label="Ask SafeShift"
            className="ss-fab fixed right-6 bottom-6 z-50 grid size-14 place-items-center rounded-[18px] border border-line-strong bg-s2 shadow-[var(--shadow-float),0_0_40px_-10px_var(--brand-glow)] transition-transform hover:-translate-y-0.5 hover:scale-[1.03]"
          >
            <span className="spin" />
            <Sparkles className="size-[22px] text-brand" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="left">Ask SafeShift</TooltipContent>
      </Tooltip>
    </>
  )
}
