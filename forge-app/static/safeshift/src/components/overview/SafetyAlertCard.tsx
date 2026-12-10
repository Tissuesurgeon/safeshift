import { BadgeCheck } from "lucide-react"
import { Icon, type IconName } from "@/components/common/Icon"
import { Orb } from "@/components/common/Orb"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { liveAlert } from "@/data/sample"

const BAR_HEIGHTS = [44, 36, 52, 48]

/** The live safety alert: a pattern the safety lead approved, pushed into tonight's handover. */
export function SafetyAlertCard() {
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
        <Badge variant="neutral" className="ml-auto bg-s3/80">
          <BadgeCheck /> Approved by safety lead
        </Badge>
      </div>
      <h2 className="relative text-[26px] leading-[1.15] font-bold tracking-[-0.035em]">
        <em className="text-crit not-italic">{liveAlert.headline}</em> {liveAlert.rest}
      </h2>
      <div className="relative">
        <div className="flex h-14 items-end gap-2" aria-label="Falls per night, last 14 nights">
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
        {liveAlert.actions.map((a) => (
          <li key={a.text} className="flex items-center gap-2.5 text-[13.5px] text-text-2">
            <Icon name={a.icon as IconName} className="size-4 text-crit" />
            {a.text}
          </li>
        ))}
      </ul>
      <div className="relative mt-auto flex items-center gap-2 text-xs text-muted-foreground">
        <Orb size={18} flat /> Spotted by SafeShift agent · added to tonight's handover
      </div>
    </Card>
  )
}
