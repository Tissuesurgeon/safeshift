import { useEffect, useState } from "react"
import { Flag, ListChecks, NotebookPen, ScanSearch, Sparkles } from "lucide-react"
import { CountUp } from "@/components/common/CountUp"
import { Eyebrow } from "@/components/common/Eyebrow"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Kbd } from "@/components/ui/kbd"
import { useBundle } from "@/api/useBundle"
import { flow } from "@/store/flow"

/** Greeting, countdown to handover, readiness ring and the two main actions. */
export function HeroCard() {
  const { data } = useBundle()
  if (!data) return null
  const shift = data.header
  const me = data.me
  const left = shift.flagsLeft
  const hh = String(Math.floor(shift.minutesLeft / 60)).padStart(2, "0")
  const mm = String(shift.minutesLeft % 60).padStart(2, "0")
  const greet = greeting(shift.now)

  return (
    <Card className="ss-hero-wash ss-fade-up gap-6 p-8">
      <div className="relative flex items-start justify-between gap-6">
        <div>
          <Eyebrow>{shift.shift} · {shift.dates}</Eyebrow>
          <h1 className="mt-3 text-[40px] leading-[1.05] font-bold tracking-[-0.045em]">
            {greet}, {me.first}.
            <br />
            <span className="ss-grad-text">Handover in {shift.minutesLeft} minutes.</span>
          </h1>
          <p className="mt-3 max-w-[46ch] text-[15px] text-text-2">
            {shift.totalPatients} patients on {shift.ward}. {shift.watchCount} need close watching, and {left} {left === 1 ? "note" : "notes"} may need an incident report before you hand over.
          </p>
        </div>
        <div className="flex-none text-right">
          <div className="font-mono text-[44px] leading-none font-medium tracking-[-0.06em]">
            {hh}<span className="text-muted-foreground">:</span>{mm}
          </div>
          <div className="mt-2 text-xs text-muted-foreground">until {shift.handoverAt} handover</div>
        </div>
      </div>

      <div className="relative flex items-center gap-6 rounded-xl border bg-s2 p-5">
        <ReadinessRing pct={shift.readinessPct} />
        <div className="grid flex-1 grid-cols-3 gap-4">
          <Stat icon={<NotebookPen />} label="Notes reviewed" value={shift.notesReviewed} of={`/${shift.notesTotal}`} />
          <Stat icon={<Flag />} label="Possible incidents" value={left} of=" to check" danger={left > 0} />
          <Stat icon={<ListChecks />} label="Tasks done" value={shift.tasksDone} of={`/${shift.tasksTotal}`} />
        </div>
      </div>

      <div className="relative flex items-center gap-3">
        <Button variant="brand" size="xl" onClick={() => flow.go("notes")}>
          <ScanSearch /> {left ? `Review ${left} flagged ${left === 1 ? "note" : "notes"}` : "Review notes"}
        </Button>
        <Button variant="soft" size="xl" onClick={() => flow.go("handover")}>
          <Sparkles /> Write handover
        </Button>
        <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
          <Kbd className="border border-line-strong bg-s2 font-mono">N</Kbd> next step
        </span>
      </div>
    </Card>
  )
}

function Stat({ icon, label, value, of, danger }: { icon: React.ReactNode; label: string; value: number; of: string; danger?: boolean }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5">{icon}{label}</div>
      <div className={`mt-1 font-mono text-xl font-medium tracking-[-0.04em] ${danger ? "text-crit" : ""}`}>
        {value}
        <small className="text-sm text-muted-foreground">{of}</small>
      </div>
    </div>
  )
}

function ReadinessRing({ pct }: { pct: number }) {
  const C = 2 * Math.PI * 38
  const [offset, setOffset] = useState(C)
  useEffect(() => {
    const t = setTimeout(() => setOffset(C * (1 - pct / 100)), 80)
    return () => clearTimeout(t)
  }, [C, pct])
  return (
    <div className="relative size-22 flex-none" role="img" aria-label={`${pct}% ready for handover`}>
      <svg viewBox="0 0 88 88" className="size-22 -rotate-90">
        <defs>
          <linearGradient id="ring-grad">
            <stop offset="0" stopColor="var(--brand)" />
            <stop offset="1" stopColor="var(--brand-2)" />
          </linearGradient>
        </defs>
        <circle cx="44" cy="44" r="38" fill="none" stroke="var(--surface-4)" strokeWidth="8" />
        <circle
          cx="44" cy="44" r="38" fill="none" stroke="url(#ring-grad)" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)" }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-xl font-semibold tracking-[-0.04em]">
        <CountUp to={pct} />%
      </span>
    </div>
  )
}

function greeting(now: string) {
  const h = Number(now.split(":")[0])
  if (h >= 5 && h < 12) return "Morning"
  if (h >= 12 && h < 18) return "Afternoon"
  return "Evening"
}
