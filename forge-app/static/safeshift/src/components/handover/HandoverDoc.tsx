import { ChevronRight, CircleArrowRight, Check, Eye, FileText, Globe, ListTodo, OctagonAlert, Pencil, ShieldAlert, Siren, Sparkles } from "lucide-react"
import { BedChip } from "@/components/common/BedChip"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { useBundle } from "@/api/useBundle"
import { SevBadge } from "@/components/common/SevBadge"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import type { DocRow, HandoverSection, WatchCard } from "@/shared/types"
import { cn } from "@/lib/utils"

const SECTION_ICONS = { siren: Siren, eye: Eye, "list-todo": ListTodo, "shield-alert": ShieldAlert, text: Check }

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
  const Icon = SECTION_ICONS[s.kind === "text" ? "text" : s.icon]
  let inner: React.ReactNode = null
  if (s.kind === "text") {
    const n = Math.round(s.body.length * p)
    inner = <p className="text-[14.5px] leading-relaxed text-text-2">{p >= 1 ? s.body : <>{s.body.slice(0, n)}<Caret /></>}</p>
  } else if (s.kind === "alert") {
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

export interface DocModel {
  title: string
  subtitle: string
  meta: string
  sections: HandoverSection[]
  source?: "llm" | "template"
}

/**
 * The Confluence page the agent writes. `shown` = how many sections are revealed (fractional = streaming the next one);
 * `more` = further sections are still coming (render a skeleton after the last one).
 */
export function HandoverDoc({ doc, shown, more, state, reviewer, crumb }: {
  doc: DocModel
  shown: number
  more: boolean
  state: "writing" | "ready" | "published"
  reviewer?: string
  crumb?: string
}) {
  const { data } = useBundle()
  const secs = doc.sections
  const me = data?.me
  const agent = doc.source !== "template"
  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center gap-2 border-b px-5 py-3 text-[12.5px] text-muted-foreground">
        <span className="grid size-[18px] place-items-center rounded bg-[#1868DB] text-white"><FileText className="size-3" strokeWidth={2.6} /></span>
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">Confluence</span> <ChevronRight className="size-3.5 flex-none" /> <span className="truncate">SafeShift handovers</span> <ChevronRight className="size-3.5 flex-none" />
          <b className="truncate font-semibold text-foreground">{crumb ?? `${doc.title} · ${doc.subtitle}`}</b>
        </span>
        <span className="ml-auto">
          {state === "writing" && <Badge variant="neutral"><Pencil />Draft</Badge>}
          {state === "ready" && <Badge variant="ok"><Check strokeWidth={2.6} />Ready to publish</Badge>}
          {state === "published" && <Badge variant="ok"><Globe />Published</Badge>}
        </span>
      </div>
      <article className="min-h-[640px] px-12 pt-9 pb-12">
        <h1 className="my-2 text-[30px] leading-tight font-bold tracking-[-0.045em]">
          {doc.title} <span className="font-medium text-muted-foreground">· {doc.subtitle}</span>
        </h1>
        <div className="mb-6 flex flex-wrap items-center gap-3 text-[13px] text-muted-foreground">
          {agent ? <Badge variant="agent"><Sparkles />Written by SafeShift agent</Badge> : <Badge variant="neutral">Built from your notes</Badge>}
          <span>{doc.meta}</span>
          {me && <NurseAvatar id={me.initials} size="sm" />}
          <span>{state === "published" ? `Checked by ${reviewer ?? me?.name ?? "the nurse"}` : `To be checked by ${me?.name ?? "you"}`}</span>
        </div>
        {secs.map((s, i) =>
          shown >= i + 1 ? (
            <Section key={i} s={s} p={1} live={false} />
          ) : shown > i ? (
            <Section key={i} s={s} p={shown - i} live={state === "writing"} />
          ) : (
            <Skeleton key={i} />
          ),
        )}
        {more && <Skeleton />}
        {!more && secs.length === 0 && state !== "writing" && (
          <p className="mt-8 text-[14px] text-text-2">Quiet shift: no patients to watch, open tasks or incidents.</p>
        )}
      </article>
    </Card>
  )
}
