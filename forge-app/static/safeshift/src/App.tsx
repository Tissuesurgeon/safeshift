import { useEffect, useState } from "react"
import { AdminScreen } from "@/components/admin/AdminScreen"
import { getForgeContext } from "@/lib/forge"
import { AgentPanel } from "@/components/agent/AgentPanel"
import { CommandBar } from "@/components/agent/CommandBar"
import { HandoverScreen } from "@/components/handover/HandoverScreen"
import { IncidentSheet } from "@/components/incident/IncidentSheet"
import { SafetyLeadScreen } from "@/components/lead/SafetyLeadScreen"
import { NotesScreen } from "@/components/notes/NotesScreen"
import { OverviewScreen } from "@/components/overview/OverviewScreen"
import { PublishedScreen } from "@/components/published/PublishedScreen"
import { FlowBar } from "@/components/shell/FlowBar"
import { TopBar } from "@/components/shell/TopBar"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { setTheme } from "@/lib/theme"
import { flow, useFlow, type Route } from "@/store/flow"

const SCREENS: Record<Route, () => React.JSX.Element> = {
  overview: OverviewScreen,
  notes: NotesScreen,
  handover: HandoverScreen,
  published: PublishedScreen,
  lead: SafetyLeadScreen,
}

export default function App() {
  const [moduleKey, setModuleKey] = useState<string | null>(null)
  useEffect(() => {
    void getForgeContext().then((ctx) => setModuleKey(ctx?.moduleKey ?? "standalone"))
  }, [])
  if (moduleKey === null) return null
  if (moduleKey === "safeshift-admin") {
    return (
      <TooltipProvider delayDuration={250}>
        <div className="ss-bg-glow" aria-hidden />
        <AdminScreen />
        <Toaster position="bottom-center" richColors={false} closeButton={false} />
      </TooltipProvider>
    )
  }
  return <Shell />
}

function Shell() {
  const route = useFlow((s) => s.route)
  const themeRequest = useFlow((s) => s.themeRequest)

  useEffect(() => {
    if (themeRequest) {
      setTheme(themeRequest, false)
      flow.clearThemeRequest()
    }
  }, [themeRequest])

  // Keyboard: Ctrl/⌘K opens Ask SafeShift, N moves to the next step, Esc closes the panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = flow.get()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        flow.setCmd(!s.cmdOpen)
        return
      }
      if (e.key === "Escape" && s.panelOpen) flow.setPanel(false)
      const typing = (e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable]")
      if (e.key.toLowerCase() === "n" && !e.metaKey && !e.ctrlKey && !e.altKey && !typing && !s.cmdOpen && s.sheetNoteId == null) {
        flow.next()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const Screen = SCREENS[route]
  return (
    <TooltipProvider delayDuration={250}>
      <div className="ss-bg-glow" aria-hidden />
      <TopBar />
      <FlowBar />
      <main key={route} className="ss-fade-up relative z-[1] mx-auto max-w-[1400px] px-8 pt-8 pb-24">
        <Screen />
      </main>
      <IncidentSheet />
      <CommandBar />
      <AgentPanel />
      <Toaster position="bottom-center" richColors={false} closeButton={false} />
    </TooltipProvider>
  )
}
