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
import { Textarea } from "@/components/ui/textarea"
import { ApiError, apiFetch } from "@/lib/api"
import type { AidType, Location } from "@/lib/types"

type Errors = Partial<
  Record<"aid_type_id" | "quantity" | "note" | "location_id", string>
>

export function DonationForm({
  locations,
  goodsAidTypes,
  defaultLocationId,
}: {
  locations: Location[]
  goodsAidTypes: AidType[]
  defaultLocationId: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  const preset = locations.find((l) => String(l.location_id) === defaultLocationId)
  const presetAid = preset?.needs.find((n) => n.unit === "pieces")
  const [aidTypeId, setAidTypeId] = useState(
    presetAid ? String(presetAid.aid_type_id) : String(goodsAidTypes[0]?.aid_type_id ?? "")
  )
  const [locationId, setLocationId] = useState(presetAid && preset ? String(preset.location_id) : "")
  const [quantity, setQuantity] = useState("")
  const [note, setNote] = useState("")
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)

  const choices = locations.filter((l) =>
    l.needs.some((n) => String(n.aid_type_id) === aidTypeId)
  )

  function validate(): Errors {
    const e: Errors = {}
    if (!aidTypeId) e.aid_type_id = "Choose clothes or blankets."
    const count = Number(quantity)
    if (!Number.isInteger(count) || count < 1)
      e.quantity = "Enter a whole number of pieces (at least 1)."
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
        await apiFetch("/api/donations", {
          method: "POST",
          json: {
            aid_type_id: Number(aidTypeId),
            quantity: Number(quantity),
            note: note.trim() || null,
            location_id: locationId ? Number(locationId) : null,
          },
        })
        router.push("/me?tab=donations&submitted=donation")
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
          <CardTitle>What are you giving?</CardTitle>
          <CardDescription>
            Clothes and blankets are counted in pieces.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field data-invalid={!!errors.aid_type_id}>
                <FieldLabel htmlFor="aid_type_id">Item</FieldLabel>
                <NativeSelect
                  id="aid_type_id"
                  className="w-full"
                  value={aidTypeId}
                  onChange={(e) => {
                    setAidTypeId(e.target.value)
                    setLocationId("")
                  }}
                >
                  {goodsAidTypes.map((a) => (
                    <NativeSelectOption key={a.aid_type_id} value={String(a.aid_type_id)}>
                      {a.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <FieldError>{errors.aid_type_id}</FieldError>
              </Field>
              <Field data-invalid={!!errors.quantity}>
                <FieldLabel htmlFor="quantity">Pieces</FieldLabel>
                <Input
                  id="quantity"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  aria-invalid={!!errors.quantity}
                />
                <FieldError>{errors.quantity}</FieldError>
              </Field>
            </div>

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
                  Only areas that need this item are listed.
                </FieldDescription>
              )}
            </Field>

            <Field data-invalid={!!errors.note}>
              <FieldLabel htmlFor="note">Note (optional)</FieldLabel>
              <Textarea
                id="note"
                rows={3}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. New fleece blankets, collected by our student club"
              />
              <FieldError>{errors.note}</FieldError>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send donation"}
        </Button>
      </div>
    </form>
  )
}
