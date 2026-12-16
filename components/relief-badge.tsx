import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { RELIEF_ICON, RELIEF_SHORT } from "@/lib/relief"
import type { ReliefType } from "@/lib/types"

const STYLE: Record<ReliefType, string> = {
  winter: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200",
  flood: "bg-teal-100 text-teal-900 dark:bg-teal-400/15 dark:text-teal-200",
  both: "bg-indigo-100 text-indigo-900 dark:bg-indigo-400/15 dark:text-indigo-200",
}

/** Winter / Flood / Winter + flood. */
export function ReliefBadge({
  type,
  className,
}: {
  type: ReliefType
  className?: string
}) {
  const Icon = RELIEF_ICON[type]
  return (
    <Badge className={cn("border-transparent", STYLE[type], className)}>
      <Icon data-icon="inline-start" aria-hidden />
      {RELIEF_SHORT[type]}
    </Badge>
  )
}
