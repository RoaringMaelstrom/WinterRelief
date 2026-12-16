"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { AlertCircleIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ApiError, apiFetch } from "@/lib/api"
import type { ManagedUser } from "@/lib/types"

type Action = "remove-admin" | "remove-volunteer" | "delete"

const COPY: Record<Action, { button: string; title: string; body: string; confirm: string }> = {
  "remove-admin": {
    button: "Remove admin",
    title: "Remove this admin?",
    body: "They become a general user and lose access to review, user management and reports.",
    confirm: "Remove admin",
  },
  "remove-volunteer": {
    button: "Remove volunteer",
    title: "Remove the volunteer role?",
    body: "They become a general user. Their open volunteer requests are withdrawn; days already completed and their certificates stay.",
    confirm: "Remove volunteer role",
  },
  delete: {
    button: "Delete",
    title: "Delete this account?",
    body: "They can no longer sign in and their pending submissions are withdrawn. Approved pledges, donations and certificates stay on record.",
    confirm: "Delete account",
  },
}

/** Row buttons for one account. Each one asks for confirmation first. */
export function UserActions({
  user,
  isLastAdmin,
}: {
  user: ManagedUser
  isLastAdmin: boolean
}) {
  const router = useRouter()
  const [action, setAction] = useState<Action | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (user.account_status === "deleted") {
    return <span className="text-sm text-muted-foreground">No actions</span>
  }

  const available: Action[] = []
  if (user.role === "admin") available.push("remove-admin")
  if (user.role === "volunteer") available.push("remove-volunteer")
  available.push("delete")

  function close() {
    setAction(null)
    setError(null)
  }

  function confirm() {
    if (!action) return
    setError(null)
    startTransition(async () => {
      try {
        await apiFetch(`/api/admin/users/${user.user_id}/${action}`, { method: "POST" })
        const self = user.is_self && (action === "delete")
        close()
        // Deleting yourself ends your session; everything else just refreshes.
        if (self) router.push("/")
        router.refresh()
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Something went wrong.")
        if (err instanceof ApiError && err.status === 409) router.refresh()
      }
    })
  }

  const copy = action ? COPY[action] : null
  const blockedByLastAdmin = (a: Action) => isLastAdmin && (a === "remove-admin" || a === "delete")

  return (
    <>
      <div className="flex flex-wrap justify-end gap-1.5">
        {available.map((a) => (
          <Button
            key={a}
            size="sm"
            variant={a === "delete" ? "destructive" : "outline"}
            disabled={blockedByLastAdmin(a)}
            title={blockedByLastAdmin(a) ? "The last remaining admin can't be removed or deleted." : undefined}
            onClick={() => setAction(a)}
          >
            {COPY[a].button}
          </Button>
        ))}
      </div>
      <Dialog open={action !== null} onOpenChange={(open) => !open && close()}>
        {copy && (
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{copy.title}</DialogTitle>
              <DialogDescription>
                {user.name} ({user.email}). {copy.body}
                {user.is_self && " This is your own account."}
              </DialogDescription>
            </DialogHeader>
            {error && (
              <Alert variant="destructive">
                <AlertCircleIcon aria-hidden />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={close} disabled={pending}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={confirm} disabled={pending}>
                {pending ? "Working…" : copy.confirm}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  )
}
