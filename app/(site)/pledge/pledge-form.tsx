"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { AlertCircleIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import type { AidType, Location } from "@/lib/types"

type Errors = Partial<Record<"amount" | "aid_type_id" | "location_id", string>>

const GENERAL_FUND = "fund"

export function PledgeForm({
  locations,
  moneyAidTypes,
  defaultLocationId,
}: {
  locations: Location[]
  moneyAidTypes: AidType[]
  defaultLocationId: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  // If the page was opened from an area, start on the first money need it has.
  const preset = locations.find((l) => String(l.location_id) === defaultLocationId)
  const presetAid = preset?.needs.find((n) => n.unit === "taka")
  const [purpose, setPurpose] = useState(
    presetAid ? String(presetAid.aid_type_id) : GENERAL_FUND
  )
  const [locationId, setLocationId] = useState(presetAid && preset ? String(preset.location_id) : "")
  const [amount, setAmount] = useState("")
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)

  const isFund = purpose === GENERAL_FUND
  const aidTypeId = isFund ? null : Number(purpose)
  const choices = locations.filter((l) =>
    l.needs.some((n) => n.aid_type_id === aidTypeId)
  )

  function validate(): Errors {
    const e: Errors = {}
    const value = Number(amount)
    if (!amount || !(value > 0)) e.amount = "Enter an amount above zero."
    else if (!/^\d+(\.\d{1,2})?$/.test(amount.trim()))
      e.amount = "Use at most 2 decimal places."
    return e
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    startTransition(async () => {
      try {
        await apiFetch("/api/pledges", {
          method: "POST",
          json: {
            amount: Number(amount),
            aid_type_id: aidTypeId,
            location_id: !isFund && locationId ? Number(locationId) : null,
          },
        })
        router.push("/me?tab=pledges&submitted=pledge")
        router.refresh()
      } catch (err) {
        if (err instanceof ApiError) {
          setErrors(err.fields as Errors)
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
      <Card>
        <CardHeader>
          <CardTitle>Where should it go?</CardTitle>
          <CardDescription>
            Money can go to the general fund, or to food, shelter or medicine.
            To count toward an area&apos;s need, name that area too.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={!!errors.aid_type_id}>
              <FieldLabel htmlFor="purpose">Purpose</FieldLabel>
              <NativeSelect
                id="purpose"
                className="w-full"
                value={purpose}
                onChange={(e) => {
                  setPurpose(e.target.value)
                  setLocationId("")
                }}
              >
                <NativeSelectOption value={GENERAL_FUND}>
                  General fund (wherever it is needed most)
                </NativeSelectOption>
                {moneyAidTypes.map((a) => (
                  <NativeSelectOption key={a.aid_type_id} value={String(a.aid_type_id)}>
                    {a.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <FieldError>{errors.aid_type_id}</FieldError>
            </Field>

            {!isFund && (
              <Field data-invalid={!!errors.location_id}>
                <FieldLabel htmlFor="location_id">Area (optional)</FieldLabel>
                <NativeSelect
                  id="location_id"
                  className="w-full"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  aria-invalid={!!errors.location_id}
                >
                  <NativeSelectOption value="">No particular area</NativeSelectOption>
                  {choices.map((l) => (
                    <NativeSelectOption key={l.location_id} value={String(l.location_id)}>
                      {l.area}, {l.district}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                {errors.location_id ? (
                  <FieldError>{errors.location_id}</FieldError>
                ) : (
                  <FieldDescription>
                    Only areas that need this kind of aid are listed. Without an
                    area, the pledge counts toward no area&apos;s need.
                  </FieldDescription>
                )}
              </Field>
            )}
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>How much?</CardTitle>
        </CardHeader>
        <CardContent>
          <Field data-invalid={!!errors.amount}>
            <FieldLabel htmlFor="amount">Amount (taka)</FieldLabel>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground" aria-hidden>
                ৳
              </span>
              <Input
                id="amount"
                type="number"
                inputMode="decimal"
                min={0.01}
                step={0.01}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="sm:max-w-56"
                aria-invalid={!!errors.amount}
              />
            </div>
            <FieldError>{errors.amount}</FieldError>
          </Field>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send pledge"}
        </Button>
      </div>
    </form>
  )
}
