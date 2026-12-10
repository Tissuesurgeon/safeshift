import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useBundle } from "@/api/useBundle"
import { cn } from "@/lib/utils"

/** Staff avatar (initials on a per-person gradient). Staff only — patients never get avatars. */
export function NurseAvatar({ id, size = "default", me, className, tooltip = true }: { id: string; size?: "sm" | "default" | "lg"; me?: boolean; className?: string; tooltip?: boolean }) {
  const n = useStaff(id)
  const av = (
    <Avatar
      size={size}
      className={cn(me && "ring-2 ring-brand ring-offset-2 ring-offset-background", "after:border-white/10", className)}
      style={{ ["--h" as string]: n.hue }}
    >
      <AvatarFallback
        className="bg-[linear-gradient(140deg,hsl(var(--h)_80%_86%),hsl(calc(var(--h)+40)_70%_78%))] text-[11px] font-semibold text-[hsl(var(--h)_70%_22%)] group-data-[size=sm]/avatar:text-[9.5px] dark:bg-[linear-gradient(140deg,hsl(var(--h)_60%_38%),hsl(calc(var(--h)+40)_55%_24%))] dark:text-[hsl(var(--h)_90%_88%)]"
      >
        {id}
      </AvatarFallback>
    </Avatar>
  )
  if (!tooltip) return av
  return (
    <Tooltip>
      <TooltipTrigger asChild>{av}</TooltipTrigger>
      <TooltipContent>{n.name} · {n.role}</TooltipContent>
    </Tooltip>
  )
}

const hueOf = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)

/** Staff member by initials (from the bundle's staff map); unknown staff get a stable generated hue. */
export function useStaff(id: string) {
  const { data } = useBundle()
  return data?.staff?.[id] ?? { id, name: id, role: "Staff", hue: hueOf(id) }
}
