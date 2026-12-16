"use client"

import { useRouter } from "next/navigation"
import { useActionState } from "react"
import { AlertCircleIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/password-input"
import { ApiError, apiFetch } from "@/lib/api"
import type { User } from "@/lib/types"

type FieldName = "name" | "email" | "phone" | "password" | "confirm_password"

type Values = { name: string; email: string; phone: string }

type State = {
  values: Values
  error?: string
  fieldErrors: Partial<Record<FieldName, string>>
  done?: boolean
}

const INITIAL: State = {
  values: { name: "", email: "", phone: "" },
  fieldErrors: {},
}

const MIN_PASSWORD = 8
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Bangladeshi mobile numbers: 01XXXXXXXXX, optionally prefixed with +88 / 88.
const BD_PHONE_RE = /^(?:\+?88)?01[3-9]\d{8}$/

function validate(
  values: Values,
  password: string,
  confirm: string
): State["fieldErrors"] {
  const errors: State["fieldErrors"] = {}
  if (values.name.length < 2) errors.name = "Enter your full name."
  else if (values.name.length > 100)
    errors.name = "Name must be 100 characters or fewer."
  if (!EMAIL_RE.test(values.email))
    errors.email = "Enter a valid email address."
  if (!BD_PHONE_RE.test(values.phone))
    errors.phone = "Enter a Bangladeshi mobile number, e.g. 01712345678."
  if (password.length < MIN_PASSWORD)
    errors.password = `Use at least ${MIN_PASSWORD} characters.`
  if (confirm !== password) errors.confirm_password = "Passwords don't match."
  return errors
}

export function SignUpForm({ next }: { next: string }) {
  const router = useRouter()

  async function signUp(_prev: State, formData: FormData): Promise<State> {
    const values: Values = {
      name: String(formData.get("name") ?? "").trim(),
      email: String(formData.get("email") ?? "").trim(),
      phone: String(formData.get("phone") ?? "").replace(/[\s-]/g, ""),
    }
    const password = String(formData.get("password") ?? "")
    const confirm = String(formData.get("confirm_password") ?? "")

    const fieldErrors = validate(values, password, confirm)
    if (Object.keys(fieldErrors).length > 0) return { values, fieldErrors }

    try {
      // Registering also signs the new user in (the API sets the session).
      await apiFetch<User>("/api/auth/register", {
        method: "POST",
        json: { ...values, password },
      })
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          return {
            values,
            fieldErrors: {
              email: "An account with this email already exists.",
            },
          }
        }
        return {
          values,
          fieldErrors: err.fields as State["fieldErrors"],
          error: err.message,
        }
      }
      throw err
    }

    router.replace(next)
    router.refresh()
    return { values, fieldErrors: {}, done: true }
  }

  const [state, formAction, pending] = useActionState(signUp, INITIAL)
  const busy = pending || state.done === true
  const errors = state.fieldErrors

  return (
    <form action={formAction} noValidate>
      <FieldGroup>
        {state.error && (
          <Alert variant="destructive">
            <AlertCircleIcon aria-hidden />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        <TextField
          id="name"
          label="Full name"
          autoComplete="name"
          defaultValue={state.values.name}
          error={errors.name}
        />
        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          defaultValue={state.values.email}
          error={errors.email}
        />
        <TextField
          id="phone"
          label="Mobile number"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="01712345678"
          defaultValue={state.values.phone}
          error={errors.phone}
        />

        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            aria-describedby="password-hint"
            required
          />
          {errors.password ? (
            <FieldError id="password-hint">{errors.password}</FieldError>
          ) : (
            <FieldDescription id="password-hint">
              At least {MIN_PASSWORD} characters.
            </FieldDescription>
          )}
        </Field>

        <Field data-invalid={!!errors.confirm_password}>
          <FieldLabel htmlFor="confirm_password">Confirm password</FieldLabel>
          <PasswordInput
            id="confirm_password"
            name="confirm_password"
            autoComplete="new-password"
            aria-invalid={!!errors.confirm_password}
            aria-describedby={
              errors.confirm_password ? "confirm_password-error" : undefined
            }
            required
          />
          <FieldError id="confirm_password-error">
            {errors.confirm_password}
          </FieldError>
        </Field>

        <p className="text-sm text-muted-foreground">
          Everyone starts as a general user. You can ask to become a volunteer
          from your account once you&apos;re signed in.
        </p>

        <Button type="submit" size="lg" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </Button>
      </FieldGroup>
    </form>
  )
}

function TextField({
  id,
  label,
  error,
  ...props
}: {
  id: FieldName
  label: string
  error?: string
} & Omit<React.ComponentProps<typeof Input>, "id" | "name">) {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        required
        {...props}
      />
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </Field>
  )
}
