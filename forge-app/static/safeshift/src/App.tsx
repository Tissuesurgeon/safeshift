import { useEffect, useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ShieldPlus } from "lucide-react"
import { useSetupStatus } from "@/api/hooks"
import { EmptyState, ErrorCard, SkeletonCard } from "@/components/common/States"
import { IssuePanel } from "@/components/panel/IssuePanel"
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

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, refetchOnWindowFocus: true, retry: 1 },
  },
})

export default function App() {
  const [moduleKey, setModuleKey] = useState<string | null>(null)
  useEffect(() => {
    void getForgeContext().then((ctx) => setModuleKey(ctx?.moduleKey ?? "standalone"))
  }, [])
  if (moduleKey === null) return null
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={250}>
        {moduleKey === "safeshift-issue-panel" ? (
          <IssuePanel />
        ) : moduleKey === "safeshift-admin" ? (
          <>
            <div className="ss-bg-glow" aria-hidden />
            <AdminScreen />
          </>
        ) : (
          <MainGate />
        )}
        <Toaster position="bottom-center" richColors={false} closeButton={false} />
      </TooltipProvider>
    </QueryClientProvider>
  )
}

/** First run: admins get the setup screen inline; everyone else gets a friendly pointer. */
function MainGate() {
  const status = useSetupStatus()
  if (status.isPending) {
    return (
      <main className="relative z-[1] mx-auto grid max-w-[880px] gap-5 px-8 pt-16">
        <div className="ss-bg-glow" aria-hidden />
        <SkeletonCard lines={5} />
      </main>
    )
  }
  if (status.error) {
    return (
      <main className="relative z-[1] mx-auto max-w-[880px] px-8 pt-16">
        <ErrorCard error={status.error} onRetry={() => void status.refetch()} title="SafeShift couldn't start" />
      </main>
    )
  }
  const s = status.data
  if (!s.configured) {
    if (s.isAdmin) {
      return (
        <>
          <div className="ss-bg-glow" aria-hidden />
          <AdminScreen firstRun onDone={() => void status.refetch()} />
        </>
      )
    }
    return (
      <main className="relative z-[1] mx-auto max-w-[640px] px-8 pt-24">
        <div className="ss-bg-glow" aria-hidden />
        <EmptyState
          icon={<ShieldPlus />}
          title="SafeShift isn't set up yet"
          body="Ask your Jira admin to open Jira settings → Apps → SafeShift setup. It takes about two minutes."
        />
      </main>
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
      const typing = (e.target as HTMLElement)?.closest?.("input, textarea, select, [contenteditable], [role='combobox']")
      const overlay = document.querySelector("[role='dialog'][data-state='open'], [role='alertdialog'][data-state='open']")
      if (e.key.toLowerCase() === "n" && !e.repeat && !e.isComposing && !e.metaKey && !e.ctrlKey && !e.altKey && !typing && !overlay && !s.cmdOpen && s.sheetNoteId == null) {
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
