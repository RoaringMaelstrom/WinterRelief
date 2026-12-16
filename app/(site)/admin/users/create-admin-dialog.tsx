"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { AlertCircleIcon, UserPlusIcon } from "lucide-react"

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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ApiError, apiFetch } from "@/lib/api"

const EMPTY = { name: "", email: "", phone: "", password: "" }

/** F2: create a brand-new admin account with a temporary password. */
export function CreateAdminDialog() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function set(field: keyof typeof EMPTY) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setValues((v) => ({ ...v, [field]: e.target.value }))
  }

  function close() {
    setOpen(false)
    setValues(EMPTY)
    setErrors({})
    setFormError(null)
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrors({})
    setFormError(null)
    startTransition(async () => {
      try {
        await apiFetch("/api/admin/users", { method: "POST", json: values })
        close()
        router.refresh()
      } catch (err) {
        if (err instanceof ApiError) {
          setErrors(err.fields)
          setFormError(err.message)
        } else {
          setFormError("Something went wrong. Please try again.")
        }
      }
    })
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlusIcon data-icon="inline-start" aria-hidden />
        New admin
      </Button>
      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submit} noValidate className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Create an admin account</DialogTitle>
              <DialogDescription>
                Admins register nowhere else: this is the only way to make one.
                Share the temporary password privately.
              </DialogDescription>
            </DialogHeader>
            {formError && (
              <Alert variant="destructive">
                <AlertCircleIcon aria-hidden />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}
            <FieldGroup>
              {(
                [
                  ["name", "Full name", "text", "name"],
                  ["email", "Email", "email", "email"],
                  ["phone", "Mobile number", "tel", "tel"],
                  ["password", "Temporary password", "password", "new-password"],
                ] as const
              ).map(([field, label, type, autoComplete]) => (
                <Field key={field} data-invalid={!!errors[field]}>
                  <FieldLabel htmlFor={`new-admin-${field}`}>{label}</FieldLabel>
                  <Input
                    id={`new-admin-${field}`}
                    type={type}
                    autoComplete={autoComplete}
                    value={values[field]}
                    onChange={set(field)}
                    aria-invalid={!!errors[field]}
                  />
                  {errors[field] ? (
                    <FieldError>{errors[field]}</FieldError>
                  ) : field === "phone" ? (
                    <FieldDescription>e.g. 01712345678</FieldDescription>
                  ) : null}
                </Field>
              ))}
            </FieldGroup>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Creating…" : "Create admin"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
