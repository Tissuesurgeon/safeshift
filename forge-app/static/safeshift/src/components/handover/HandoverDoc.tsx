import { ChevronRight, CircleArrowRight, Check, Eye, FileText, Globe, ListTodo, OctagonAlert, Pencil, ShieldAlert, Siren, Sparkles } from "lucide-react"
import { BedChip } from "@/components/common/BedChip"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { SevBadge } from "@/components/common/SevBadge"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { handoverDoc } from "@/data/sample"
import type { DocRow, HandoverSection, WatchCard } from "@/data/types"
import { cn } from "@/lib/utils"

const SECTION_ICONS = { siren: Siren, eye: Eye, "list-todo": ListTodo, "shield-alert": ShieldAlert }

function Caret({ sm }: { sm?: boolean }) {
  return <span className={cn("ss-caret", sm && "sm")} aria-hidden />
}

function Skeleton() {
  return (
    <div aria-hidden>
      <div className="ss-shimmer mt-8 h-3! w-36" />
      <div className="ss-shimmer w-[92%]" />
      <div className="ss-shimmer w-[70%]" />
    </div>
  )
}

function StatusCell({ row }: { row: DocRow }) {
  if (row.status === "Overdue") return <Badge variant="critical">Overdue</Badge>
  if (row.status === "Sent") return <Badge variant="ok"><Check strokeWidth={2.6} />Sent</Badge>
  return <Badge variant="neutral">{row.status}</Badge>
}

function WatchCardView({ c, writing, chars }: { c: WatchCard; writing?: boolean; chars?: number }) {
  return (
    <div className={cn("ss-pop grid gap-2 rounded-xl border bg-s2 p-4", writing && "ss-writing")}>
      <div className="flex items-center gap-2">
        <BedChip bed={c.bed} className="text-[13px]" />
        <b className="font-semibold">{c.initials}</b>
        <span className="ml-auto"><SevBadge level={c.risk} /></span>
      </div>
      <p className="text-[13.5px] leading-normal text-text-2">
        {writing ? c.summary.slice(0, chars) : c.summary}
        {writing && <Caret sm />}
      </p>
      {writing ? (
        <div className="ss-shimmer my-0.5! w-[55%]" />
      ) : (
        <div className="flex items-center gap-1.5 text-[13px] font-medium">
          <CircleArrowRight className="size-3.5 text-brand" /> {c.action}
        </div>
      )}
    </div>
  )
}

function Section({ s, p, live }: { s: HandoverSection; p: number; live: boolean }) {
  const Icon = SECTION_ICONS[s.icon]
  let inner: React.ReactNode = null
  if (s.kind === "alert") {
    const full = `${s.lead} ${s.body}`
    const n = Math.round(full.length * p)
    inner = (
      <div className="flex gap-3 rounded-xl border border-crit/30 bg-crit-soft px-5 py-4">
        <OctagonAlert className="mt-1 size-4 flex-none text-crit" />
        <p className="text-[15px] leading-relaxed">
          {p >= 1 ? (<><b className="text-crit">{s.lead}</b> {s.body}</>) : (<>{full.slice(0, n)}<Caret /></>)}
        </p>
      </div>
    )
  } else if (s.kind === "cards") {
    const total = s.cards.length
    const k = Math.floor(total * p)
    const frac = total * p - k
    inner = (
      <div className="grid grid-cols-2 gap-3">
        {s.cards.slice(0, k).map((c) => <WatchCardView key={c.bed} c={c} />)}
        {k < total && <WatchCardView c={s.cards[k]} writing chars={Math.max(1, Math.round(s.cards[k].summary.length * Math.min(1, frac * 1.3)))} />}
      </div>
    )
  } else {
    const k = Math.ceil(s.rows.length * p)
    inner = (
      <table className="w-full border-collapse text-sm">
        <tbody>
          {s.rows.slice(0, k).map((r) => (
            <tr key={r.key} className="ss-pop border-b">
              <td className="w-24 px-2 py-2.5 font-mono whitespace-nowrap text-text-2">{r.key}</td>
              <td className="px-2 py-2.5">{r.what}</td>
              <td className="px-2 py-2.5 text-right"><StatusCell row={r} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    )
    if (live && p < 1) inner = <>{inner}<Caret /></>
  }
  return (
    <section>
      <h2 className="mt-6 mb-3 flex items-center gap-2 font-mono text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">
        <Icon className="size-3.5" /> {s.title}
      </h2>
      {inner}
    </section>
  )
}

/** The Confluence page the agent writes. progress 0..1 controls how much has streamed in. */
export function HandoverDoc({ progress, state }: { progress: number; state: "writing" | "ready" | "published" }) {
  const secs = handoverDoc.sections
  const done = progress * secs.length
  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center gap-2 border-b px-5 py-3 text-[12.5px] text-muted-foreground">
        <span className="grid size-[18px] place-items-center rounded bg-[#1868DB] text-white"><FileText className="size-3" strokeWidth={2.6} /></span>
        <span className="flex items-center gap-1.5">
          Ward B Space <ChevronRight className="size-3.5" /> Handovers <ChevronRight className="size-3.5" />
          <b className="font-semibold text-foreground">14 Nov · Night → Day</b>
        </span>
        <span className="ml-auto">
          {state === "writing" && <Badge variant="neutral"><Pencil />Draft</Badge>}
          {state === "ready" && <Badge variant="ok"><Check strokeWidth={2.6} />Ready to publish</Badge>}
          {state === "published" && <Badge variant="ok"><Globe />Published</Badge>}
        </span>
      </div>
      <article className="min-h-[640px] px-12 pt-9 pb-12">
        <h1 className="my-2 text-[30px] leading-tight font-bold tracking-[-0.045em]">
          {handoverDoc.title} <span className="font-medium text-muted-foreground">· {handoverDoc.subtitle}</span>
        </h1>
        <div className="mb-6 flex flex-wrap items-center gap-3 text-[13px] text-muted-foreground">
          <Badge variant="agent"><Sparkles />Written by SafeShift agent</Badge>
          <span>{handoverDoc.meta}</span>
          <span>From 16 notes, 11 tasks, 2 incidents</span>
          <NurseAvatar id="RF" size="sm" />
          <span>Checked by Richard F.</span>
        </div>
        {secs.map((s, i) =>
          done >= i + 1 ? (
            <Section key={i} s={s} p={1} live={false} />
          ) : done > i ? (
            <Section key={i} s={s} p={done - i} live={state === "writing"} />
          ) : (
            <Skeleton key={i} />
          ),
        )}
      </article>
    </Card>
  )
}
