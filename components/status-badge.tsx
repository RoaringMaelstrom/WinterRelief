import {
  BanIcon,
  CheckCircle2Icon,
  ClockIcon,
  ThumbsDownIcon,
  UndoIcon,
  XCircleIcon,
  type LucideIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { VolunteerStatus } from "@/lib/types"

const AMBER =
  "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200"
const GREEN =
  "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200"
const RED = "bg-red-100 text-red-900 dark:bg-red-400/15 dark:text-red-200"
const SKY = "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200"
const GREY = "bg-muted text-muted-foreground"

const STYLES: Record<
  VolunteerStatus,
  { label: string; className: string; icon: LucideIcon }
> = {
  pending: { label: "Pending", className: AMBER, icon: ClockIcon },
  approved: { label: "Approved", className: GREEN, icon: CheckCircle2Icon },
  rejected: { label: "Rejected", className: RED, icon: XCircleIcon },
  withdrawn: { label: "Withdrawn", className: GREY, icon: UndoIcon },
  // Volunteer requests only:
  confirmed: { label: "Confirmed", className: GREEN, icon: CheckCircle2Icon },
  declined: { label: "Declined", className: GREY, icon: ThumbsDownIcon },
}

/** Pending / Approved / Rejected, plus Confirmed / Declined for volunteer requests. */
export function StatusBadge({
  status,
  approvedLabel,
}: {
  status: VolunteerStatus
  /** Volunteer requests say "Awaiting your answer" instead of "Approved". */
  approvedLabel?: string
}) {
  const style = STYLES[status]
  const Icon = status === "approved" && approvedLabel ? BanIcon : style.icon
  const className = status === "approved" && approvedLabel ? SKY : style.className
  const label = status === "approved" && approvedLabel ? approvedLabel : style.label
  return (
    <Badge className={cn("border-transparent", className)}>
      <Icon data-icon="inline-start" aria-hidden />
      {label}
    </Badge>
  )
}
