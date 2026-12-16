import { CheckCircle2Icon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { formatAmount, formatPercent } from "@/lib/format"
import type { LocationNeed } from "@/lib/types"

/** One aid type of one location: estimate, received, what remains, and "Met". */
export function NeedProgress({ need }: { need: LocationNeed }) {
  const share = need.estimated > 0 ? Math.min(need.received / need.estimated, 1) : 0
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="font-medium">{need.name}</span>
        {need.is_met ? (
          <Badge className="border-transparent bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200">
            <CheckCircle2Icon data-icon="inline-start" aria-hidden />
            Met
          </Badge>
        ) : (
          <span className="text-sm text-muted-foreground tabular-nums">
            {formatAmount(need.remaining, need.unit)} remaining
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={`${need.name} received`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(share * 100)}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width]",
            need.is_met ? "bg-emerald-500" : "bg-primary"
          )}
          style={{ width: `${share * 100}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">
        {formatAmount(need.received, need.unit)} of{" "}
        {formatAmount(need.estimated, need.unit)} · {formatPercent(share)}
      </p>
    </div>
  )
}
