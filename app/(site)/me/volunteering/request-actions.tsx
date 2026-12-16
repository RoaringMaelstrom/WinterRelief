"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { CheckIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ApiError, apiFetch } from "@/lib/api"

/** The volunteer's answer to an approved request: confirm it, or decline it. */
export function RequestActions({ joinId }: { joinId: number }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function answer(action: "confirm" | "decline") {
    setError(null)
    startTransition(async () => {
      try {
        await apiFetch(`/api/volunteer-requests/${joinId}/${action}`, { method: "POST" })
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Something went wrong.")
      } finally {
        router.refresh()
      }
    })
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex gap-2">
        <Button size="sm" onClick={() => answer("confirm")} disabled={pending}>
          <CheckIcon data-icon="inline-start" aria-hidden />
          Confirm
        </Button>
        <Button size="sm" variant="outline" onClick={() => answer("decline")} disabled={pending}>
          <XIcon data-icon="inline-start" aria-hidden />
          Decline
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
