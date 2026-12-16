"use client"

import { useRouter } from "next/navigation"
import { useActionState } from "react"
import { AlertCircleIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/password-input"
import { ApiError, apiFetch } from "@/lib/api"
import type { User } from "@/lib/types"

type FieldName = "email" | "password"

type State = {
  email: string
  error?: string
  fieldErrors: Partial<Record<FieldName, string>>
  done?: boolean
}

const INITIAL: State = { email: "", fieldErrors: {} }

export function SignInForm({ next }: { next: string }) {
  const router = useRouter()

  async function signIn(_prev: State, formData: FormData): Promise<State> {
    const email = String(formData.get("email") ?? "").trim()
    const password = String(formData.get("password") ?? "")

    const fieldErrors: State["fieldErrors"] = {}
    if (!email) fieldErrors.email = "Enter your email address."
    if (!password) fieldErrors.password = "Enter your password."
    if (Object.keys(fieldErrors).length > 0) return { email, fieldErrors }

    try {
      await apiFetch<User>("/api/auth/login", {
        method: "POST",
        json: { email, password },
      })
    } catch (err) {
      if (err instanceof ApiError) {
        return {
          email,
          fieldErrors: err.fields as State["fieldErrors"],
          error:
            err.status === 401
              ? "That email and password don't match an account."
              : err.message,
        }
      }
      throw err
    }

    router.replace(next)
    router.refresh()
    return { email, fieldErrors: {}, done: true }
  }

  const [state, formAction, pending] = useActionState(signIn, INITIAL)
  const busy = pending || state.done === true

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        {state.error && (
          <Alert variant="destructive">
            <AlertCircleIcon aria-hidden />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        <Field data-invalid={!!state.fieldErrors.email}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            defaultValue={state.email}
            aria-invalid={!!state.fieldErrors.email}
            aria-describedby={
              state.fieldErrors.email ? "email-error" : undefined
            }
            required
          />
          <FieldError id="email-error">{state.fieldErrors.email}</FieldError>
        </Field>

        <Field data-invalid={!!state.fieldErrors.password}>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            aria-invalid={!!state.fieldErrors.password}
            aria-describedby={
              state.fieldErrors.password ? "password-error" : undefined
            }
            required
          />
          <FieldError id="password-error">
            {state.fieldErrors.password}
          </FieldError>
        </Field>

        <Button type="submit" size="lg" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </FieldGroup>
    </form>
  )
}
