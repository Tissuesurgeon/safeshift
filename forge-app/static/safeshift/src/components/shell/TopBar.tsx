import { useQueryClient } from "@tanstack/react-query"
import { Bell, ChartLine, FlaskConical, Moon, RefreshCw, ShieldPlus, Sparkles, Stethoscope, Sun } from "lucide-react"
import { NurseAvatar } from "@/components/common/NurseAvatar"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useBundle } from "@/api/useBundle"
import { cn } from "@/lib/utils"
import { toggleTheme, useForgeTheme, useTheme } from "@/lib/theme"
import { flow, useFlow } from "@/store/flow"

export function TopBar() {
  const route = useFlow((s) => s.route)
  const theme = useTheme()
  const jiraTheme = useForgeTheme()
  const role = route === "lead" ? "lead" : "nurse"
  const { data, isFetching } = useBundle()
  const qc = useQueryClient()
  const wards = data?.wards ?? []
  const shift = data?.header
  const me = data?.me
  const alerts = data?.alerts.length ?? 0

  return (
    <header className="sticky top-0 z-40 grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b bg-glass px-6 backdrop-blur-xl backdrop-saturate-150">
      <div className="flex min-w-0 items-center gap-3">
        <a href="#overview" className="flex items-center gap-2.5" aria-label="SafeShift home">
          <span className="grid size-8 place-items-center rounded-[10px] bg-(image:--agent-gradient) text-[#04150F] shadow-[0_0_0_1px_rgba(255,255,255,.15)_inset,0_6px_20px_-4px_var(--brand-glow)]">
            <ShieldPlus className="size-[18px]" strokeWidth={2.4} />
          </span>
          <span className="text-[17px] font-bold tracking-[-0.03em]">SafeShift</span>
        </a>
        <Separator orientation="vertical" className="mx-1 h-6! bg-line-strong" />
        <Select value={shift?.ward ?? ""} onValueChange={(v) => flow.setWard(v)}>
          <SelectTrigger
            aria-label="Switch ward"
            className="h-9! gap-2.5 rounded-[10px] border-border bg-s1 px-3 text-text-2 shadow-none hover:border-line-strong hover:bg-s2 dark:bg-s1 dark:hover:bg-s2"
          >
            <span className="ss-live-dot" />
            <span className="whitespace-nowrap">
              <b className="font-semibold text-foreground">{shift?.ward ?? "Ward"}</b>
              <span className="hidden xl:inline"> · {shift?.wardType}</span>
            </span>
            <span className="rounded-full bg-brand-soft px-2 py-0.5 font-mono text-[11px] text-brand">{shift?.shift === "Day shift" ? "Day → Night" : "Night → Day"}</span>
          </SelectTrigger>
          <SelectContent position="popper" className="min-w-56">
            <SelectGroup>
              <SelectLabel>Your wards</SelectLabel>
              {wards.map((w) => (
                <SelectItem key={w.id} value={w.name}>
                  {w.name} <span className="text-muted-foreground">· {w.type}</span>
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {data?.sample && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="hidden h-[30px] items-center gap-2 rounded-full border bg-glass px-3 font-mono text-[11.5px] whitespace-nowrap text-muted-foreground lg:flex">
                <FlaskConical className="size-[13px] text-med" />
                Sample ward
              </span>
            </TooltipTrigger>
            <TooltipContent>All patients are made up · beds and initials only{shift?.demo ? " · demo clock" : ""}</TooltipContent>
          </Tooltip>
        )}
      </div>

      <Tabs value={role} onValueChange={(v) => flow.go(v === "lead" ? "lead" : "overview")}>
        <TabsList className="h-11! rounded-xl border bg-s1 p-1 dark:bg-s1">
          <TabsTrigger value="nurse" className="h-full! gap-2 rounded-lg px-3.5 data-active:bg-s3! data-active:shadow-[0_1px_0_rgba(255,255,255,.08)_inset,0_4px_12px_rgba(0,0,0,.3)] dark:data-active:border-transparent [:root:not(.dark)_&]:data-active:bg-white!">
            <Stethoscope /> Nurse
          </TabsTrigger>
          <TabsTrigger value="lead" className="h-full! gap-2 rounded-lg px-3.5 data-active:bg-s3! data-active:shadow-[0_1px_0_rgba(255,255,255,.08)_inset,0_4px_12px_rgba(0,0,0,.3)] dark:data-active:border-transparent [:root:not(.dark)_&]:data-active:bg-white!">
            <ChartLine /> Safety lead
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex items-center justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => flow.setCmd(true)}
          className="h-9 gap-2.5 rounded-[10px] border-border bg-s1 pr-2 pl-3 text-text-2 hover:border-brand/40 hover:text-foreground hover:shadow-[0_0_0_4px_var(--brand-soft)] dark:bg-s1"
        >
          <Sparkles className="text-brand" />
          <span className="hidden lg:inline">Ask SafeShift</span>
          <Kbd className="border border-line-strong bg-s2 font-mono text-[10.5px]">Ctrl K</Kbd>
        </Button>
        {!jiraTheme && <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-lg" onClick={toggleTheme} aria-label="Switch theme" className="rounded-[10px] text-text-2">
              {theme === "dark" ? <Sun /> : <Moon />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{theme === "dark" ? "Light theme" : "Dark theme"}</TooltipContent>
        </Tooltip>}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label="Refresh"
              className="rounded-[10px] text-text-2"
              onClick={() => void qc.invalidateQueries()}
            >
              <RefreshCw className={cn(isFetching && "animate-spin")} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Refresh from Jira</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-lg" aria-label="Notifications" className="relative rounded-[10px] text-text-2" onClick={() => flow.go("overview")}>
              <Bell />
              {alerts > 0 && <span className="absolute top-2 right-2.5 size-[7px] rounded-full bg-crit ring-2 ring-background" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{alerts ? `${alerts} active safety ${alerts === 1 ? "alert" : "alerts"}` : "No active safety alerts"}</TooltipContent>
        </Tooltip>
        {me && <NurseAvatar id={me.initials} me className="ml-1" />}
      </div>
    </header>
  )
}
