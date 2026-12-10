import { ArrowUpRight, Check, OctagonAlert, ShieldAlert, TriangleAlert } from "lucide-react"
import { bridge } from "@/lib/bridge"
import { useEffect, useState } from "react"
import { BedChip } from "@/components/common/BedChip"
import { SevBadge } from "@/components/common/SevBadge"
import { Skeleton } from "@/components/common/States"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useIssueInfo } from "@/api/hooks"
import type { Severity } from "@/shared/types"

/** Compact Jira issue panel: bed, initials, flag, and a jump into SafeShift. */
export function IssuePanel() {
  const [ctx, setCtx] = useState<{ key?: string; appId?: string; envId?: string } | null>(null)
  useEffect(() => {
    void bridge().then(({ view }) => view.getContext()).then((c) => {
      const ext = (c.extension ?? {}) as { issue?: { key?: string } }
      const localId = String((c as { localId?: string }).localId ?? "")
      // localId: ari:cloud:ecosystem::extension/<appId>/<envId>/static/<moduleKey>
      const m = /extension\/([^/]+)\/([^/]+)\//.exec(localId)
      setCtx({ key: ext.issue?.key, appId: m?.[1], envId: m?.[2] })
    })
  }, [])
  const info = useIssueInfo(ctx?.key)
  const d = info.data

  if (!ctx || info.isPending) return <div className="grid gap-2 p-1"><Skeleton h={18} style={{ width: "60%" }} /><Skeleton h={14} /></div>
  if (info.error || !d?.isSafeShift) return <p className="p-1 text-[13px] text-muted-foreground">Not a SafeShift item.</p>

  const open = () => {
    if (ctx.appId && ctx.envId) void bridge().then(({ router }) => router.navigate(`/jira/apps/${ctx.appId}/${ctx.envId}#${d.kind === "incident" ? "lead" : "notes"}`))
  }
  const f = d.flag
  return (
    <div className="grid gap-3 p-1 text-[13.5px]">
      <div className="flex flex-wrap items-center gap-2">
        {d.bed && <BedChip bed={d.bed} />}
        {d.initials && <span className="font-semibold">{d.initials}</span>}
        <span className="text-muted-foreground">· {d.ward} · {d.shift === "night" ? "Night" : "Day"}{d.time ? ` · ${d.time}` : ""}</span>
        {d.risk && <SevBadge level={d.risk as Severity} />}
      </div>
      {f && f.status === "open" && (
        <Badge variant={f.kind === "near" ? "high" : "critical"} className="w-fit">
          {f.kind === "near" ? <TriangleAlert /> : <OctagonAlert />} {f.label} · {f.confidence}%
        </Badge>
      )}
      {f && f.status === "reported" && <Badge variant="ok" className="w-fit"><Check /> Reported{f.incidentKey ? ` · ${f.incidentKey}` : ""}</Badge>}
      {f && f.status === "dismissed" && <Badge variant="neutral" className="w-fit">Marked not an incident</Badge>}
      {d.incident && (
        <Badge variant="critical" className="w-fit"><ShieldAlert /> {d.incident.label ?? d.incident.type} · harm {d.incident.harm}</Badge>
      )}
      <Button variant="soft" size="sm" className="w-fit" onClick={open} disabled={!ctx.appId}>
        Open in SafeShift <ArrowUpRight />
      </Button>
      <p className="text-[11.5px] text-muted-foreground">Beds and initials only.</p>
    </div>
  )
}
