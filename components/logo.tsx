import Link from "next/link"
import { SnowflakeIcon } from "lucide-react"

import { cn } from "@/lib/utils"

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex items-center gap-2 rounded-md font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
    >
      <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
        <SnowflakeIcon className="size-4" aria-hidden />
      </span>
      WinterRelief
    </Link>
  )
}
