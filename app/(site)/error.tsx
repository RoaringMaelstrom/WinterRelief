"use client"

import { AlertTriangleIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageShell } from "@/components/page-header"

export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <PageShell className="max-w-xl items-center py-24 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-destructive/10">
        <AlertTriangleIcon className="size-6 text-destructive" aria-hidden />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Something went wrong
        </h1>
        <p className="text-muted-foreground">
          We couldn&apos;t load this page. Check that the WinterRelief server is
          running, then try again.
        </p>
        {process.env.NODE_ENV === "development" && error.message && (
          <p className="font-mono text-xs text-muted-foreground">
            {error.message}
          </p>
        )}
      </div>
      <Button variant="outline" onClick={reset}>
        Try again
      </Button>
    </PageShell>
  )
}
