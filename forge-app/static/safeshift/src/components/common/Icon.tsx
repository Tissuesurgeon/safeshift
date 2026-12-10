import {
  Bed, BedDouble, Eye, Footprints, HeartPulse, ListTodo, PersonStanding, Radar, ShieldAlert, Siren, Timer, type LucideProps,
} from "lucide-react"

/** Maps icon names used in sample data to Lucide components (keeps data serialisable). */
const ICONS = {
  bed: Bed,
  "bed-double": BedDouble,
  eye: Eye,
  footprints: Footprints,
  "heart-pulse": HeartPulse,
  "list-todo": ListTodo,
  "person-standing": PersonStanding,
  radar: Radar,
  "shield-alert": ShieldAlert,
  siren: Siren,
  timer: Timer,
}
export type IconName = keyof typeof ICONS

export function Icon({ name, ...props }: { name: IconName } & LucideProps) {
  const C = ICONS[name]
  return <C {...props} />
}
