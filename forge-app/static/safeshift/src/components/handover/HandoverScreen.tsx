import { useEffect, useRef, useState } from "react"
import { RefreshCw } from "lucide-react"
import { PageHead } from "@/components/common/PageHead"
import { Button } from "@/components/ui/button"
import { useHandover, useJob, useStartJob } from "@/api/hooks"
import { useBundle } from "@/api/useBundle"
import type { HandoverDraft, HandoverSection } from "@/shared/types"
import { flow, useFlow } from "@/store/flow"
import { AgentRunCard } from "./AgentRunCard"
import { HandoverDoc, type DocModel } from "./HandoverDoc"

/** Step 3: a background job writes the handover; sections stream in; the nurse checks it, then publishes. */
export function HandoverScreen() {
  const { ward, wardName, data } = useBundle()
  const freeze = useFlow((s) => s.genFreeze)
  const run = useFlow((s) => s.genRun)
  const jobId = useFlow((s) => s.handoverJobId)
  const saved = useHandover(ward)
  const start = useStartJob("handover.start")
  const job = useJob<{ draft?: Partial<HandoverDraft> & { sections: HandoverSection[] } }>(jobId, 800)
  const startedFor = useRef<string | null>(null)

  // Start a job on entry (or after "Start again") unless a draft for this shift already exists.
  useEffect(() => {
    if (!data || saved.isPending || jobId || start.isPending) return
    const key = `${ward}:${run}`
    if (startedFor.current === key) return
    if (run === 0 && saved.data?.draft) return
    startedFor.current = key
    start.mutate({ ward }, { onSuccess: (r) => flow.setHandoverJob(r.jobId) })
  }, [ward, data, run, jobId, saved.isPending, saved.data, start])

  const j = job.data
  const draft = j?.result?.draft
  const fromSaved = !jobId && saved.data?.draft ? saved.data.draft : null
  const sections = draft?.sections ?? fromSaved?.sections ?? []
  const complete = j?.status === "done" || (!!fromSaved && !jobId)
  const header = data?.header
  const doc: DocModel = {
    title: draft?.title ?? fromSaved?.title ?? `${wardName} handover`,
    subtitle: draft?.subtitle ?? fromSaved?.subtitle ?? (header?.shift === "Day shift" ? "Day → Night" : "Night → Day"),
    meta: draft?.meta ?? fromSaved?.meta ?? (header ? `${header.handoverAt} · ${header.totalPatients} patients` : ""),
    sections,
    source: draft?.source ?? fromSaved?.source,
  }

  return (
    <>
      <PageHead
        eyebrow="Step 3 of 4"
        title={<>Writing your handover <span className="font-medium text-muted-foreground">· check it, then publish</span></>}
        right={<Button variant="soft" size="sm" className="h-8" onClick={flow.restartHandover} disabled={!complete && !!jobId && j?.status !== "error"}><RefreshCw /> Start again</Button>}
      />
      <Body
        key={jobId ?? (fromSaved ? "saved" : "none")}
        doc={doc}
        complete={complete}
        freeze={freeze}
        job={fromSaved ? { status: "done", steps: [{ label: "Draft saved earlier", state: "done" }] } : j}
        ward={wardName}
        onRetry={flow.restartHandover}
        instant={!!fromSaved}
      />
    </>
  )
}

/** Animates the reveal toward the number of sections received so far. */
function useReveal(available: number, instant: boolean) {
  const [shown, setShown] = useState(instant ? available : 0)
  const target = useRef(available)
  target.current = available
  useEffect(() => {
    if (instant) return
    const id = setInterval(() => setShown((v) => (v >= target.current ? v : Math.min(target.current, v + 0.045))), 60)
    return () => clearInterval(id)
  }, [instant])
  return instant ? available : shown
}

function Body({ doc, complete, freeze, job, ward, onRetry, instant }: {
  doc: DocModel
  complete: boolean
  freeze: number | null
  job: Parameters<typeof AgentRunCard>[0]["job"]
  ward: string
  onRetry: () => void
  instant: boolean
}) {
  const t0 = useRef(performance.now())
  const [elapsed, setElapsed] = useState(0)
  const shownLive = useReveal(doc.sections.length, instant)
  const frozen = freeze != null && complete
  const shown = frozen ? freeze * doc.sections.length : shownLive
  const revealing = shown < doc.sections.length
  useEffect(() => {
    if (complete && !revealing) return
    const id = setInterval(() => setElapsed((performance.now() - t0.current) / 1000), 100)
    return () => clearInterval(id)
  }, [complete, revealing])
  const ready = complete && !revealing && !frozen
  return (
    <div className="grid grid-cols-[320px_1fr] items-start gap-6">
      <AgentRunCard job={job} elapsed={elapsed} ward={ward} source={complete ? doc.source : undefined} frozenAt={frozen ? freeze : null} onRetry={onRetry} />
      <HandoverDoc doc={doc} shown={shown} more={!complete && job?.status !== "error"} state={ready ? "ready" : "writing"} />
    </div>
  )
}
