"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { AlertCircleIcon, CheckCircle2Icon } from "lucide-react"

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
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { ApiError, apiFetch } from "@/lib/api"
import type { Location } from "@/lib/types"

type Errors = Partial<
  Record<"location_id" | "volunteer_date" | "hours", string>
>

export function VolunteerForm({
  locations,
  activeLocationIds,
  today,
  defaultLocationId,
}: {
  locations: Location[]
  activeLocationIds: number[]
  today: string
  defaultLocationId: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const active = new Set(activeLocationIds)
  const [locationId, setLocationId] = useState(
    locations.some(
      (l) =>
        String(l.location_id) === defaultLocationId &&
        !active.has(l.location_id)
    )
      ? defaultLocationId
      : ""
  )
  const [date, setDate] = useState("")
  const [hours, setHours] = useState("")
  const [errors, setErrors] = useState<Errors>({})
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  )

  function validate(): Errors {
    const e: Errors = {}
    if (!locationId) e.location_id = "Choose an area."
    if (!date) e.volunteer_date = "Choose a date."
    else if (date < today) e.volunteer_date = "Choose today or a later date."
    const h = Number(hours)
    if (!hours || !(h > 0) || h > 24)
      e.hours = "Enter between 0.5 and 24 hours."
    else if (!Number.isInteger(h * 2)) e.hours = "Use whole or half hours."
    return e
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    startTransition(async () => {
      try {
        await apiFetch("/api/volunteer-requests", {
          method: "POST",
          json: {
            location_id: Number(locationId),
            volunteer_date: date,
            hours: Number(hours),
          },
        })
        setLocationId("")
        setDate("")
        setHours("")
        setMessage({
          ok: true,
          text: "Request sent. An admin reviews it; once approved, confirm it here to join the volunteer count.",
        })
        router.refresh()
      } catch (err) {
        if (err instanceof ApiError) {
          setErrors(err.fields as Errors)
          setMessage({ ok: false, text: err.message })
        } else {
          setMessage({
            ok: false,
            text: "Something went wrong. Please try again.",
          })
        }
      }
    })
  }

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        {message && (
          <Alert variant={message.ok ? "default" : "destructive"}>
            {message.ok ? (
              <CheckCircle2Icon aria-hidden />
            ) : (
              <AlertCircleIcon aria-hidden />
            )}
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}

        <Field data-invalid={!!errors.location_id}>
          <FieldLabel htmlFor="location_id">Area</FieldLabel>
          <NativeSelect
            id="location_id"
            className="w-full"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            aria-invalid={!!errors.location_id}
          >
            <NativeSelectOption value="">Choose an area</NativeSelectOption>
            {locations.map((l) => (
              <NativeSelectOption
                key={l.location_id}
                value={String(l.location_id)}
                disabled={active.has(l.location_id)}
              >
                {l.area}, {l.district}
                {active.has(l.location_id) ? " (open request)" : ""}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError>{errors.location_id}</FieldError>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field data-invalid={!!errors.volunteer_date}>
            <FieldLabel htmlFor="volunteer_date">Date</FieldLabel>
            <Input
              id="volunteer_date"
              type="date"
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={!!errors.volunteer_date}
            />
            <FieldError>{errors.volunteer_date}</FieldError>
          </Field>
          <Field data-invalid={!!errors.hours}>
            <FieldLabel htmlFor="hours">Hours</FieldLabel>
            <Input
              id="hours"
              type="number"
              inputMode="decimal"
              min={0.5}
              max={24}
              step={0.5}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              aria-invalid={!!errors.hours}
            />
            {errors.hours ? (
              <FieldError>{errors.hours}</FieldError>
            ) : (
              <FieldDescription>Whole or half hours.</FieldDescription>
            )}
          </Field>
        </div>

        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send request"}
        </Button>
      </FieldGroup>
    </form>
  )
}
