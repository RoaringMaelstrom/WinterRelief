"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { AlertCircleIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { ApiError, apiFetch } from "@/lib/api"
import { formatAmount } from "@/lib/format"
import { RELIEF_LABEL, RELIEF_TYPES } from "@/lib/relief"
import type { AidType, Location, ReliefType } from "@/lib/types"

/** Admin edit of a listed area: its relief type and the estimate per aid type. */
export function LocationEditor({
  location,
  aidTypes,
}: {
  location: Location
  aidTypes: AidType[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [relief, setRelief] = useState<ReliefType>(location.relief_type)
  const [estimates, setEstimates] = useState<Record<number, string>>(() =>
    Object.fromEntries(location.needs.map((n) => [n.aid_type_id, String(n.estimated)]))
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const received = new Map(location.needs.map((n) => [n.aid_type_id, n.received]))

  function toggle(aidTypeId: number, on: boolean) {
    setEstimates((current) => {
      const next = { ...current }
      if (on) next[aidTypeId] = next[aidTypeId] ?? ""
      else delete next[aidTypeId]
      return next
    })
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrors({})
    setFormError(null)
    setSaved(false)

    const needs: { aid_type_id: number; estimated_amount: number }[] = []
    const found: Record<string, string> = {}
    for (const aid of aidTypes) {
      const raw = estimates[aid.aid_type_id]
      if (raw === undefined) continue
      const value = Number(raw)
      if (!raw || !(value > 0) || (aid.unit === "pieces" && !Number.isInteger(value))) {
        found[`needs.${aid.aid_type_id}`] =
          aid.unit === "pieces" ? "Enter a whole number of pieces." : "Enter an amount above zero."
      } else {
        needs.push({ aid_type_id: aid.aid_type_id, estimated_amount: value })
      }
    }
    if (needs.length === 0 && Object.keys(found).length === 0)
      found.needs = "Keep at least one kind of aid."
    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }

    startTransition(async () => {
      try {
        await apiFetch(`/api/locations/${location.location_id}`, {
          method: "PUT",
          json: { relief_type: relief, needs },
        })
        setSaved(true)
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      {formError && (
        <Alert variant="destructive">
          <AlertCircleIcon aria-hidden />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
      {saved && (
        <Alert>
          <AlertDescription>Saved. The public needs list is up to date.</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Relief type</CardTitle>
        </CardHeader>
        <CardContent>
          <NativeSelect
            aria-label="Relief type"
            className="w-full sm:max-w-xs"
            value={relief}
            onChange={(e) => setRelief(e.target.value as ReliefType)}
          >
            {RELIEF_TYPES.map((type) => (
              <NativeSelectOption key={type} value={type}>
                {RELIEF_LABEL[type]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Estimated need</CardTitle>
          <CardDescription>
            A kind of aid that already has approved contributions can&apos;t be
            removed: lower its estimate instead.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {errors.needs && <FieldError>{errors.needs}</FieldError>}
          {aidTypes.map((aid) => {
            const enabled = estimates[aid.aid_type_id] !== undefined
            const error = errors[`needs.${aid.aid_type_id}`]
            const got = received.get(aid.aid_type_id) ?? 0
            return (
              <Field key={aid.aid_type_id} orientation="horizontal" data-invalid={!!error}>
                <div className="flex w-40 shrink-0 items-center gap-2">
                  <Checkbox
                    id={`need-${aid.aid_type_id}`}
                    checked={enabled}
                    onCheckedChange={(checked) => toggle(aid.aid_type_id, checked === true)}
                  />
                  <FieldLabel htmlFor={`need-${aid.aid_type_id}`}>{aid.name}</FieldLabel>
                </div>
                <div className="flex flex-1 flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <Input
                      aria-label={`${aid.name} estimate`}
                      type="number"
                      inputMode="decimal"
                      min={aid.unit === "pieces" ? 1 : 0.01}
                      step={aid.unit === "pieces" ? 1 : 0.01}
                      disabled={!enabled}
                      value={estimates[aid.aid_type_id] ?? ""}
                      onChange={(e) =>
                        setEstimates((s) => ({ ...s, [aid.aid_type_id]: e.target.value }))
                      }
                      aria-invalid={!!error}
                    />
                    <span className="w-12 text-sm text-muted-foreground">
                      {aid.unit === "taka" ? "taka" : "pieces"}
                    </span>
                  </div>
                  {enabled && got > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {formatAmount(got, aid.unit)} received so far
                    </p>
                  )}
                  {error && <FieldError>{error}</FieldError>}
                </div>
              </Field>
            )
          })}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Back
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  )
}
