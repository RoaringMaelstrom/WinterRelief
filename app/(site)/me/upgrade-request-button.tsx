"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { Button } from "@/components/ui/button"
import { ApiError, apiFetch } from "@/lib/api"

/** F8: a general user asks an admin to make them a volunteer. */
export function UpgradeRequestButton({ again = false }: { again?: boolean }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function ask() {
    setError(null)
    startTransition(async () => {
      try {
        await apiFetch("/api/upgrade-requests", { method: "POST" })
        router.push("/me?tab=upgrade&submitted=upgrade")
        router.refresh()
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Something went wrong.")
        router.refresh()
      }
    })
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button onClick={ask} disabled={pending}>
        {pending ? "Sending…" : again ? "Ask again" : "Ask to become a volunteer"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
