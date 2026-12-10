import { ScanSearch } from "lucide-react"
import { Orb } from "@/components/common/Orb"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { flagsLeft } from "@/lib/actions"
import { flow, useFlow } from "@/store/flow"

export function AgentSummaryCard() {
  const left = useFlow((s) => flagsLeft(s.reported, s.dismissed))
  return (
    <Card className="ss-agent-border gap-0 p-6">
      <div className="mb-3 flex items-center gap-3">
        <Orb size={36} />
        <div>
          <b className="font-semibold">SafeShift agent</b>
          <div className="text-[12.5px] text-muted-foreground">Read 16 notes · 2 min ago</div>
        </div>
      </div>
      <p className="mb-4 text-[13.5px] text-text-2">
        {left > 0 ? (
          <>I found <b className="text-foreground">{left} notes</b> that sound like a fall, a late medicine dose and a near miss. Check them and I'll fill in the incident forms for you.</>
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
