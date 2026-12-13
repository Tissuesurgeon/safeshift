import { useEffect, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  BookOpen, Check, CircleSlash, Clock3, Database, FlaskConical, LifeBuoy, Loader2, Settings2, ShieldCheck, Sparkles, Trash2, UserRoundCheck, X,
} from "lucide-react"
import { toast } from "sonner"
import { Orb } from "@/components/common/Orb"
import { ErrorCard, SkeletonCard } from "@/components/common/States"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  errorHint, errorText, toastError, useJob, useRequestTypes, useSafetyLead, useSaveSetup, useSetupOptions, useSetupStatus, useStartJob,
} from "@/api/hooks"
import { rovoEnabled } from "@/lib/rovo"
import { cn } from "@/lib/utils"

const NONE = "__none__"

/** Setup: products, ward project, handover space, incidents, safety leads, clock, and the one-click sample ward. */
export function AdminScreen({ firstRun = false, onDone }: { firstRun?: boolean; onDone?: () => void }) {
  const status = useSetupStatus()
  const options = useSetupOptions(!!status.data?.isAdmin)
  const rovo = useQuery({ queryKey: ["rovo.enabled"], queryFn: rovoEnabled, staleTime: Infinity })

  if (status.error) return <Shell firstRun={firstRun}><ErrorCard error={status.error} onRetry={() => void status.refetch()} /></Shell>
  if (status.isPending) return <Shell firstRun={firstRun}><SkeletonCard lines={6} /><SkeletonCard lines={4} /></Shell>
  const s = status.data
  if (!s.isAdmin) {
    return (
      <Shell firstRun={firstRun}>
        <Card className="gap-3 p-7">
          <div className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-4 text-brand" /> Only Jira admins can change SafeShift setup</div>
          <p className="text-[13.5px] text-text-2">Ask your Jira admin to open <b>Jira settings → Apps → SafeShift setup</b>.</p>
        </Card>
      </Shell>
    )
  }

  return (
    <Shell firstRun={firstRun}>
      <ProductChecklist products={s.products} rovo={rovo.data} />
      {options.isPending ? <SkeletonCard lines={6} /> : options.error ? <ErrorCard error={options.error} onRetry={() => void options.refetch()} /> : (
        <ConfigForm status={s} options={options.data} onSaved={onDone} />
      )}
      {s.configured && <SafetyLeads isLead={s.isSafetyLead} count={s.config?.safetyLeads.length ?? 0} />}
      {s.configured && <SampleData seeded={!!s.config?.seededAt} onSeeded={onDone} />}
    </Shell>
  )
}

function Shell({ children, firstRun }: { children: React.ReactNode; firstRun: boolean }) {
  return (
    <main className="relative z-[1] mx-auto grid max-w-[880px] gap-5 px-8 pt-10 pb-24">
      <div className="mb-2 flex items-center gap-4">
        <span className="grid size-12 place-items-center rounded-2xl bg-(image:--agent-gradient) text-[#04150F] shadow-[0_6px_20px_-4px_var(--brand-glow)]">
          <Settings2 className="size-6" />
        </span>
        <div>
          <h1 className="text-[28px] leading-tight font-bold tracking-[-0.04em]">{firstRun ? "Set up SafeShift (2 minutes)" : "SafeShift setup"}</h1>
          <p className="text-[14px] text-text-2">Pick where ward notes live, where handovers are published and where incidents go. Then load the sample ward.</p>
        </div>
      </div>
      {children}
    </main>
  )
}

function Row({ ok, label, hint, icon }: { ok: boolean | undefined; label: string; hint?: React.ReactNode; icon: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <span className="mt-0.5 grid size-8 flex-none place-items-center rounded-lg bg-s3 text-text-2 [&_svg]:size-4">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-medium">{label}</div>
        {hint && <div className="text-[12.5px] text-muted-foreground">{hint}</div>}
      </div>
      {ok === undefined ? (
        <Badge variant="neutral"><Loader2 className="animate-spin" /> Checking</Badge>
      ) : ok ? (
        <Badge variant="ok"><Check strokeWidth={2.6} /> Connected</Badge>
      ) : (
        <Badge variant="neutral"><CircleSlash /> Not available</Badge>
      )}
    </div>
  )
}

function ProductChecklist({ products, rovo }: { products: { jira: boolean; confluence: boolean; jsm: boolean }; rovo?: boolean }) {
  return (
    <Card className="gap-0 px-6 py-4">
      <h2 className="mb-1 text-[15px] font-semibold tracking-[-0.02em]">1 · Products on this site</h2>
      <Row ok={products.jira} icon={<Database />} label="Jira" hint="Required. Notes, tasks and patients are Jira issues." />
      <Separator />
      <Row ok={products.confluence} icon={<BookOpen />} label="Confluence" hint={products.confluence ? "Handovers are published as Confluence pages." : "Optional. Connect Confluence in admin.atlassian.com → Apps → Connected apps. Handovers stay in SafeShift until then."} />
      <Separator />
      <Row ok={products.jsm} icon={<LifeBuoy />} label="Jira Service Management" hint={products.jsm ? "Incidents can go to a service desk." : "Optional. Without it, incidents are logged as Jira issues labelled ss-incident."} />
      <Separator />
      <Row ok={rovo} icon={<Sparkles />} label="Rovo" hint={rovo === false ? "Optional. Without Rovo, Ask SafeShift answers inside the app." : "Chat with the SafeShift agent in Rovo."} />
    </Card>
  )
}

function ConfigForm({ status, options, onSaved }: {
  status: NonNullable<ReturnType<typeof useSetupStatus>["data"]>
  options: NonNullable<ReturnType<typeof useSetupOptions>["data"]>
  onSaved?: () => void
}) {
  const c = status.config
  const save = useSaveSetup()
  const [projectKey, setProjectKey] = useState(c?.projectKey ?? "")
  const [spaceId, setSpaceId] = useState(c?.confluence?.spaceId ?? NONE)
  const [jiraMode, setJiraMode] = useState(c ? c.incidentMode === "jira" : !options.jsm.desks.length)
  const [deskId, setDeskId] = useState(c?.jsm?.serviceDeskId ?? options.jsm.desks[0]?.id ?? "")
  const [rtId, setRtId] = useState(c?.jsm?.requestTypeId ?? "")
  const [clock, setClock] = useState<"demo" | "live">(c?.clock.mode ?? "demo")
  const rts = useRequestTypes(jiraMode ? undefined : deskId)
  const chosenRt = rts.data?.find((r) => r.id === rtId)
  const rtProblem = rts.data && !rts.data.some((r) => r.usable)
    ? "No request type in this desk works with SafeShift (it sends only a summary and description). Pick another desk, or log incidents as Jira issues."
    : chosenRt && !chosenRt.usable ? `SafeShift can't use this request type: ${chosenRt.reason}. Pick another one.` : ""

  useEffect(() => {
    if (!rtId && rts.data?.length) {
      const usable = rts.data.filter((r) => r.usable)
      const pick = usable.find((r) => /incident|safety|report/i.test(r.name)) ?? usable[0]
      if (pick) setRtId(pick.id)
    }
  }, [rts.data, rtId])

  const submit = () =>
    save.mutate(
      {
        projectKey,
        confluenceSpaceId: spaceId === NONE ? null : spaceId,
        incidentMode: jiraMode ? "jira" : "jsm",
        serviceDeskId: jiraMode ? null : deskId,
        requestTypeId: jiraMode ? null : rtId,
        clockMode: clock,
      },
      {
        onSuccess: () => {
          toast.success("Setup saved", { description: `Ward project ${projectKey}` })
          onSaved?.()
        },
        onError: toastError,
      },
    )

  const trigger = "h-10 w-full rounded-[10px] border-line-strong bg-field"

  return (
    <Card className="gap-5 p-6">
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.02em]">2 · Ward project</h2>
        <p className="text-[12.5px] text-muted-foreground">Shift notes, tasks and patients are Task issues in this Jira project.</p>
        <div className="mt-3">
          {options.projects.length ? (
            <Select value={projectKey} onValueChange={setProjectKey}>
              <SelectTrigger className={trigger} aria-label="Ward project"><SelectValue placeholder="Pick a Jira project" /></SelectTrigger>
              <SelectContent position="popper">
                {options.projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name} <span className="text-muted-foreground">· {p.key}</span></SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <p className="rounded-lg border border-dashed px-3 py-3 text-[13px] text-text-2">No suitable project yet. Create a Jira project named <b>SafeShift Ward</b> (any template), then refresh this page.</p>
          )}
        </div>
      </div>

      <Separator />
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.02em]">3 · Handover space</h2>
        <p className="text-[12.5px] text-muted-foreground">Published handovers go under a "SafeShift handovers" page in this Confluence space.</p>
        <div className="mt-3">
          <Select value={spaceId} onValueChange={setSpaceId} disabled={!options.confluence.connected}>
            <SelectTrigger className={trigger} aria-label="Confluence space"><SelectValue /></SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value={NONE}>Keep handovers in SafeShift only</SelectItem>
              {options.confluence.spaces.map((sp) => <SelectItem key={sp.id} value={sp.id}>{sp.name} <span className="text-muted-foreground">· {sp.key}</span></SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Separator />
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.02em]">4 · Incidents</h2>
        <div className="mt-2 flex items-center justify-between gap-3">
          <Label htmlFor="jira-mode" className="block font-normal">
            Log incidents as Jira issues instead
            <small className="block text-xs text-muted-foreground">Uses the ward project with the label ss-incident. Pick this if you don't use JSM.</small>
          </Label>
          <Switch id="jira-mode" checked={jiraMode} onCheckedChange={setJiraMode} disabled={!options.jsm.desks.length} className="data-checked:bg-brand" />
        </div>
        {!jiraMode && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Select value={deskId} onValueChange={(v) => { setDeskId(v); setRtId("") }}>
              <SelectTrigger className={trigger} aria-label="Service desk"><SelectValue placeholder="Service desk" /></SelectTrigger>
              <SelectContent position="popper">
                {options.jsm.desks.map((d) => <SelectItem key={d.id} value={d.id}>{d.projectName} <span className="text-muted-foreground">· {d.projectKey}</span></SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={rtId} onValueChange={setRtId} disabled={!rts.data}>
              <SelectTrigger className={trigger} aria-label="Request type"><SelectValue placeholder={rts.isPending ? "Loading…" : "Request type"} /></SelectTrigger>
              <SelectContent position="popper">
                {(rts.data ?? []).map((r) => (
                  <SelectItem key={r.id} value={r.id} disabled={!r.usable}>
                    {r.name}{!r.usable && <span className="text-muted-foreground"> · can't use: {r.reason}</span>}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {rtProblem && <p className="col-span-2 text-[12.5px] text-destructive">{rtProblem}</p>}
          </div>
        )}
      </div>

      <Separator />
      <div>
        <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em]"><Clock3 className="size-4 text-brand" /> 5 · Clock</h2>
        <p className="text-[12.5px] text-muted-foreground">Demo pins the sample shift at 06:18, 42 minutes before the 07:00 handover, so it always looks like the end of a night shift.</p>
        <ToggleGroup type="single" value={clock} onValueChange={(v) => v && setClock(v as "demo" | "live")} spacing={0} className="mt-3 w-fit rounded-[9px] border bg-s2 p-[3px]">
          <ToggleGroupItem value="demo" size="sm" className="h-8! rounded-md! px-3 data-[state=on]:bg-s4">Demo · 06:18</ToggleGroupItem>
          <ToggleGroupItem value="live" size="sm" className="h-8! rounded-md! px-3 data-[state=on]:bg-s4">Live · real time</ToggleGroupItem>
        </ToggleGroup>
      </div>

      {save.error && <p role="alert" className="rounded-lg border border-crit/30 bg-crit-soft px-3 py-2 text-[13px] text-crit">{errorText(save.error)} <span className="text-text-2">{errorHint(save.error)}</span></p>}
      <div className="flex justify-end">
        <Button variant="brand" size="lg" onClick={submit} disabled={!projectKey || save.isPending || (!jiraMode && (!deskId || !rtId || !!rtProblem))}>
          {save.isPending ? <Loader2 className="animate-spin" /> : <Check />} Save setup
        </Button>
      </div>
    </Card>
  )
}

function SafetyLeads({ isLead, count }: { isLead: boolean; count: number }) {
  const lead = useSafetyLead()
  return (
    <Card className="flex-row items-center gap-4 p-6">
      <span className="grid size-10 flex-none place-items-center rounded-xl bg-s3 text-text-2"><UserRoundCheck className="size-5" /></span>
      <div className="flex-1">
        <h2 className="text-[15px] font-semibold tracking-[-0.02em]">6 · Safety leads</h2>
        <p className="text-[12.5px] text-muted-foreground">Only safety leads can approve patterns into handovers. {count} {count === 1 ? "lead" : "leads"} set.</p>
      </div>
      <Button variant={isLead ? "soft" : "brand"} onClick={() => lead.mutate(!isLead)} disabled={lead.isPending}>
        {isLead ? <><X /> Remove me</> : <><ShieldCheck /> Make me a safety lead</>}
      </Button>
    </Card>
  )
}

function SampleData({ seeded, onSeeded }: { seeded: boolean; onSeeded?: () => void }) {
  const qc = useQueryClient()
  const seed = useStartJob("setup.seed")
  const unseed = useStartJob("setup.unseed")
  const [jobId, setJobId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const job = useJob<{ counts?: Record<string, number>; deleted?: number }>(jobId)
  const j = job.data
  const running = !!jobId && j?.status !== "done" && j?.status !== "error"

  useEffect(() => {
    if (!j || !jobId) return
    if (j.status === "done") {
      if (j.type === "seed") {
        const c = j.result?.counts ?? {}
        toast.success(`${"Ward B"} is ready`, { description: `${c.patients ?? 8} patients, ${c.notes ?? 16} notes, ${c.tasks ?? 11} tasks, ${c.incidents ?? 0} past incidents` })
        onSeeded?.()
      } else {
        toast.success("Sample data removed", { description: `${j.result?.deleted ?? 0} issues deleted` })
      }
      setJobId(null)
      void qc.invalidateQueries()
    } else if (j.status === "error") {
      toast.error("That didn't finish", { description: j.error })
      setJobId(null)
    }
  }, [j, jobId, qc, onSeeded])

  return (
    <Card className="ss-agent-border gap-4 p-6">
      <div className="flex items-start gap-4">
        <Orb size={40} fast={running} />
        <div className="flex-1">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em]">
            7 · Sample ward {seeded && <Badge variant="ok"><FlaskConical /> Loaded</Badge>}
          </h2>
          <p className="text-[13px] text-text-2">
            One click creates a realistic night shift on Ward B (8 patients, 16 notes, 11 tasks) plus 16 weeks of incident history across five wards. Beds and initials only — all made up.
          </p>
        </div>
      </div>
      {running && j && (
        <div className="grid gap-3 rounded-xl border bg-s2 p-4">
          <Progress value={Math.round(j.progress * 100)} className="h-2 bg-s3" indicatorClassName="bg-linear-to-r from-brand to-brand-2" />
          <ol className="grid gap-1.5 text-[13px]">
            {j.steps.map((st) => (
              <li key={st.label} className={cn("flex items-center gap-2", st.state === "pending" && "text-muted-foreground")}>
                {st.state === "done" ? <Check className="size-3.5 text-brand" strokeWidth={3} /> : st.state === "active" ? <span className="ss-spinner size-3.5 rounded-full" /> : <span className="size-3.5 rounded-full border border-line-strong" />}
                {st.label}
              </li>
            ))}
          </ol>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="brand"
          size="xl"
          disabled={running || seed.isPending}
          onClick={() => seed.mutate({}, { onSuccess: (r) => setJobId(r.jobId) })}
        >
          <FlaskConical /> {seeded ? "Reload sample ward" : "Load sample ward"}
        </Button>
        {seeded && (
          <Button variant="danger" size="xl" disabled={running || unseed.isPending} onClick={() => setConfirm(true)}>
            <Trash2 /> Remove sample data
          </Button>
        )}
      </div>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove sample data?</DialogTitle>
            <DialogDescription>This deletes every Jira issue labelled ss-sample, plus SafeShift's patterns, handovers and read receipts. Your own issues are not touched.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirm(false)
                unseed.mutate({}, { onSuccess: (r) => setJobId(r.jobId) })
              }}
            >
              <Trash2 /> Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <p className="text-xs text-muted-foreground">Loading again replaces the previous sample ward, so it's safe to click twice.</p>
    </Card>
  )
}
