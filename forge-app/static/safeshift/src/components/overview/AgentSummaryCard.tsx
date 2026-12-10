import { ScanSearch } from "lucide-react"
import { Orb } from "@/components/common/Orb"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useBundle } from "@/api/useBundle"
import { flow } from "@/store/flow"

export function AgentSummaryCard() {
  const { data, dataUpdatedAt } = useBundle()
  if (!data) return null
  const left = data.header.flagsLeft
  const byAgent = data.summary.source === "llm"
  const mins = Math.max(0, Math.round((Date.now() - dataUpdatedAt) / 60000))
  return (
    <Card className="ss-agent-border gap-0 p-6">
      <div className="mb-3 flex items-center gap-3">
        <Orb size={36} />
        <div>
          <b className="font-semibold">{byAgent ? "Written by SafeShift agent" : "Summary from your notes"}</b>
          <div className="text-[12.5px] text-muted-foreground">
            Read {data.header.notesTotal} notes · {mins < 1 ? "just now" : `${mins} min ago`}
          </div>
        </div>
      </div>
      <p className="mb-4 text-[13.5px] text-text-2">
        {data.summary.text ? (
          data.summary.text
        ) : left > 0 ? (
          <>I found <b className="text-foreground">{left} notes</b> that may need an incident report. Check them and I'll fill in the incident forms for you.</>
        ) : (
          <>All flagged notes are checked. <b className="text-foreground">You're ready to write the handover.</b></>
        )}
      </p>
      <Button variant="agent" size="lg" className="w-full" onClick={() => flow.go(left > 0 ? "notes" : "handover")}>
        <ScanSearch /> {left > 0 ? "Show me" : "Write handover"}
      </Button>
    </Card>
  )
}
