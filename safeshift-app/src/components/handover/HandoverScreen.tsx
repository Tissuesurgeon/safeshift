import { useEffect, useState } from "react"
import { RefreshCw } from "lucide-react"
import { PageHead } from "@/components/common/PageHead"
import { Button } from "@/components/ui/button"
import { flow, useFlow } from "@/store/flow"
import { AgentRunCard } from "./AgentRunCard"
import { HandoverDoc } from "./HandoverDoc"

/** Step 3 — the agent streams the handover page; the nurse checks it, then publishes. */
export function HandoverScreen() {
  const freeze = useFlow((s) => s.genFreeze)
  const run = useFlow((s) => s.genRun)
  return (
    <>
      <PageHead
        eyebrow="Step 3 of 4"
        title={<>Writing your handover <span className="font-medium text-muted-foreground">· check it, then publish</span></>}
        right={<Button variant="soft" size="sm" className="h-8" onClick={flow.restartHandover}><RefreshCw /> Start again</Button>}
      />
      {freeze != null ? <HandoverBody progress={freeze} elapsed={freeze * 9} /> : <LiveHandover key={run} />}
    </>
  )
}

/** Simulated stream. In Forge this would follow the Rovo agent / Forge function progress. */
function LiveHandover() {
  const [p, setP] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const t0 = performance.now()
    const id = setInterval(() => {
      setElapsed((performance.now() - t0) / 1000)
      setP((v) => {
        const n = Math.min(1, v + 0.012)
        if (n >= 1) clearInterval(id)
        return n
      })
    }, 110)
    return () => clearInterval(id)
  }, [])
  return <HandoverBody progress={p} elapsed={elapsed} />
}

function HandoverBody({ progress, elapsed }: { progress: number; elapsed: number }) {
  return (
    <div className="grid grid-cols-[320px_1fr] items-start gap-6">
      <AgentRunCard progress={progress} elapsed={elapsed} />
      <HandoverDoc progress={progress} state={progress >= 1 ? "ready" : "writing"} />
    </div>
  )
}
