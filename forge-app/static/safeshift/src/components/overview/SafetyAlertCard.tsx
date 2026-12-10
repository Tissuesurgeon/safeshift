import { BadgeCheck, ShieldCheck } from "lucide-react"
import { Icon, type IconName } from "@/components/common/Icon"
import { Orb } from "@/components/common/Orb"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { useBundle } from "@/api/useBundle"

const BAR_HEIGHTS = [44, 36, 52, 48]

/** The live safety alert: a pattern the safety lead approved, pushed into tonight's handover. */
const ACTION_ICONS: IconName[] = ["footprints", "bed", "eye"]

export function SafetyAlertCard() {
  const { data } = useBundle()
  const liveAlert = data?.alerts[0]
  if (!data) return null
  if (!liveAlert) return <CalmCard ward={data.header.ward} shift={data.header.shift} />
  const more = data.alerts.length - 1
  // Give each night with a fall its own bar height (for rhythm), empty nights a stub
  const heights = liveAlert.days.map((v, i) => (v ? BAR_HEIGHTS[liveAlert.days.slice(0, i).filter(Boolean).length % 4] : 8))
  return (
    <Card className="ss-alert-card ss-fade-up relative gap-4 p-7" style={{ animationDelay: "60ms" }}>
      <span aria-hidden className="ss-breathe pointer-events-none absolute -top-25 -right-20 size-65 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--sev-critical)_35%,transparent),transparent_65%)] blur-[10px]" />
      <div className="relative flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-[0.08em] text-crit">
          <i className="ss-blink size-[7px] rounded-full bg-crit" />
          LIVE SAFETY ALERT
        </span>
        {more > 0 && <Badge variant="critical" className="ml-auto">+{more} more</Badge>}
        <Badge variant="neutral" className={more > 0 ? "bg-s3/80" : "ml-auto bg-s3/80"}>
          <BadgeCheck /> Approved by {liveAlert.approvedBy ? `${liveAlert.approvedBy} (safety lead)` : "safety lead"}
        </Badge>
      </div>
      <h2 className="relative text-[26px] leading-[1.15] font-bold tracking-[-0.035em]">
        <em className="text-crit not-italic">{liveAlert.headline}</em> {liveAlert.rest}
      </h2>
      <div className="relative">
        <div className="flex h-14 items-end gap-2" aria-label="Incidents per day, last 14 days">
          {liveAlert.days.map((v, i) => (
            <span
              key={i}
              className={v ? "flex-1 rounded-t-md rounded-b-[3px] bg-linear-to-b from-crit to-crit/35 shadow-[0_0_16px_-2px_var(--sev-critical)]" : "flex-1 rounded-t-md rounded-b-[3px] bg-s3"}
              style={{ height: heights[i] }}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between font-mono text-[10.5px] text-muted-foreground">
          <span>{liveAlert.from}</span>
          <span>{liveAlert.to}</span>
        </div>
      </div>
      <div className="relative grid grid-cols-3 gap-2">
        {liveAlert.stats.map((s) => (
          <div key={s.label} className="rounded-[10px] border border-crit/20 bg-crit/8 px-3 py-2.5">
            <b className="block font-mono text-lg font-semibold tracking-[-0.04em]">{s.value}</b>
            <span className="text-[11.5px] text-muted-foreground">{s.label}</span>
          </div>
        ))}
      </div>
      <ul className="relative grid gap-2">
        {liveAlert.actions.map((a, i) => (
          <li key={a} className="flex items-center gap-2.5 text-[13.5px] text-text-2">
            <Icon name={ACTION_ICONS[i % ACTION_ICONS.length]} className="size-4 flex-none text-crit" />
            {a}
          </li>
        ))}
      </ul>
      <div className="relative mt-auto flex items-center gap-2 text-xs text-muted-foreground">
        <Orb size={18} flat /> Spotted by SafeShift agent · added to this ward's handovers
      </div>
    </Card>
  )
}

function CalmCard({ ward, shift }: { ward: string; shift: string }) {
  return (
    <Card className="ss-fade-up relative gap-4 p-7" style={{ animationDelay: "60ms" }}>
      <div className="relative flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-[0.08em] text-brand">
          <i className="size-[7px] rounded-full bg-brand" />
          SAFETY ALERTS
        </span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-6 text-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
          <ShieldCheck className="size-6" />
        </span>
        <h2 className="text-[20px] leading-tight font-bold tracking-[-0.03em]">No active safety alerts for {ward} {shift === "Night shift" ? "nights" : "days"}</h2>
        <p className="max-w-[38ch] text-[13.5px] text-text-2">When the safety lead approves a pattern for this ward, it shows up here and at the top of the next handover.</p>
      </div>
      <div className="relative mt-auto flex items-center gap-2 text-xs text-muted-foreground">
        <Orb size={18} flat /> SafeShift agent checks incidents every hour
      </div>
    </Card>
  )
}
