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
import { Checkbox } from "@/components/ui/checkbox"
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
import { cn } from "@/lib/utils"
import { ApiError, apiFetch } from "@/lib/api"
import { RELIEF_ICON, RELIEF_LABEL, RELIEF_TYPES } from "@/lib/relief"
import type { AidType, Geo, ReliefType } from "@/lib/types"

const MAX_DESCRIPTION = 1000

type Errors = Record<string, string>

export function LocationRequestForm({
  geo,
  aidTypes,
}: {
  geo: Geo
  aidTypes: AidType[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [relief, setRelief] = useState<ReliefType | "">("")
  const [division, setDivision] = useState("")
  const [district, setDistrict] = useState("")
  const [area, setArea] = useState("")
  const [description, setDescription] = useState("")
  const [people, setPeople] = useState("")
  const [selected, setSelected] = useState<Record<number, boolean>>({})
  const [amounts, setAmounts] = useState<Record<number, string>>({})
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)

  const districts =
    geo.divisions.find((d) => d.name === division)?.districts ?? []

  function validate(): Errors {
    const e: Errors = {}
    if (!relief) e.relief_type = "Choose the kind of relief needed."
    if (!division) e.division = "Choose a division."
    if (!district) e.district = "Choose a district."
    if (area.trim().length < 2)
      e.area = "Enter the area, e.g. a union or village."
    if (!description.trim()) e.description = "Describe the situation briefly."
    const count = Number(people)
    if (!Number.isInteger(count) || count < 1)
      e.people_affected = "Enter how many people are affected (at least 1)."
    const chosen = aidTypes.filter((a) => selected[a.aid_type_id])
    if (chosen.length === 0) e.needs = "Choose at least one kind of aid."
    for (const aid of chosen) {
      const value = Number(amounts[aid.aid_type_id])
      if (!amounts[aid.aid_type_id] || !(value > 0)) {
        e[`needs.${aid.aid_type_id}`] = "Enter an estimate above zero."
      } else if (aid.unit === "pieces" && !Number.isInteger(value)) {
        e[`needs.${aid.aid_type_id}`] = "Use a whole number of pieces."
      }
    }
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
        await apiFetch("/api/location-requests", {
          method: "POST",
          json: {
            relief_type: relief,
            division,
            district,
            area,
            description,
            people_affected: Number(people),
            needs: aidTypes
              .filter((a) => selected[a.aid_type_id])
              .map((a) => ({
                aid_type_id: a.aid_type_id,
                estimated_amount: Number(amounts[a.aid_type_id]),
              })),
          },
        })
        router.push("/me?submitted=location")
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

      <Card>
        <CardHeader>
          <CardTitle>What kind of relief?</CardTitle>
          <CardDescription>
            Choose winter relief for cold waves, flood relief for floods, or
            both if the area suffers from each. An admin may adjust it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <fieldset className="grid gap-2 sm:grid-cols-3">
            <legend className="sr-only">Relief type</legend>
            {RELIEF_TYPES.map((type) => {
              const Icon = RELIEF_ICON[type]
              const checked = relief === type
              return (
                <label
                  key={type}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg border p-3 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                    checked && "border-primary/50 bg-primary/5"
                  )}
                >
                  <input
                    type="radio"
                    name="relief_type"
                    value={type}
                    checked={checked}
                    onChange={() => setRelief(type)}
                    className="sr-only"
                  />
                  <Icon className="size-5 text-primary" aria-hidden />
                  <span className="font-medium">{RELIEF_LABEL[type]}</span>
                </label>
              )
            })}
          </fieldset>
          {errors.relief_type && (
            <FieldError className="mt-2">{errors.relief_type}</FieldError>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Where is it?</CardTitle>
          <CardDescription>
            An area can be listed only once. If it&apos;s already on the list,
            you can pledge or donate to it instead.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field data-invalid={!!errors.division}>
                <FieldLabel htmlFor="division">Division</FieldLabel>
                <NativeSelect
                  id="division"
                  className="w-full"
                  value={division}
                  onChange={(e) => {
                    setDivision(e.target.value)
                    setDistrict("")
                  }}
                  aria-invalid={!!errors.division}
                >
                  <NativeSelectOption value="">
                    Choose a division
                  </NativeSelectOption>
                  {geo.divisions.map((d) => (
                    <NativeSelectOption key={d.name} value={d.name}>
                      {d.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <FieldError>{errors.division}</FieldError>
              </Field>
              <Field data-invalid={!!errors.district}>
                <FieldLabel htmlFor="district">District</FieldLabel>
                <NativeSelect
                  id="district"
                  className="w-full"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  disabled={!division}
                  aria-invalid={!!errors.district}
                >
                  <NativeSelectOption value="">
                    {division ? "Choose a district" : "Choose a division first"}
                  </NativeSelectOption>
                  {districts.map((name) => (
                    <NativeSelectOption key={name} value={name}>
                      {name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <FieldError>{errors.district}</FieldError>
              </Field>
            </div>
            <Field data-invalid={!!errors.area}>
              <FieldLabel htmlFor="area">Area</FieldLabel>
              <Input
                id="area"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. Char Jatrapur"
                maxLength={100}
                aria-invalid={!!errors.area}
              />
              {errors.area ? (
                <FieldError>{errors.area}</FieldError>
              ) : (
                <FieldDescription>
                  The union, village or char, as people there call it.
                </FieldDescription>
              )}
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What&apos;s happening?</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={!!errors.people_affected}>
              <FieldLabel htmlFor="people_affected">People affected</FieldLabel>
              <Input
                id="people_affected"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={people}
                onChange={(e) => setPeople(e.target.value)}
                className="sm:max-w-48"
                aria-invalid={!!errors.people_affected}
              />
              <FieldError>{errors.people_affected}</FieldError>
            </Field>
            <Field data-invalid={!!errors.description}>
              <FieldLabel htmlFor="description">Short description</FieldLabel>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={MAX_DESCRIPTION}
                rows={4}
                placeholder="Who is affected, and why do they need help now?"
                aria-invalid={!!errors.description}
              />
              {errors.description ? (
                <FieldError>{errors.description}</FieldError>
              ) : (
                <FieldDescription>
                  {description.length} / {MAX_DESCRIPTION} characters
                </FieldDescription>
              )}
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What&apos;s needed?</CardTitle>
          <CardDescription>
            Tick each kind of aid and estimate how much. Clothes and blankets
            are counted in pieces; food, shelter and medicine in taka. The
            reviewer may adjust these.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Aid needed</legend>
            {aidTypes.map((aid) => {
              const id = aid.aid_type_id
              const checked = !!selected[id]
              const error = errors[`needs.${id}`]
              return (
                <div
                  key={id}
                  className={cn(
                    "grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1 rounded-lg border p-3 sm:grid-cols-[auto_8rem_1fr]",
                    checked && "border-primary/40 bg-primary/5"
                  )}
                >
                  <Checkbox
                    id={`aid-${id}`}
                    checked={checked}
                    onCheckedChange={(value) =>
                      setSelected((s) => ({ ...s, [id]: value }))
                    }
                  />
                  <label htmlFor={`aid-${id}`} className="font-medium">
                    {aid.name}
                  </label>
                  <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                    {aid.unit === "taka" && (
                      <span className="text-muted-foreground" aria-hidden>
                        ৳
                      </span>
                    )}
                    <Input
                      id={`amount-${id}`}
                      type="number"
                      inputMode="decimal"
                      min={aid.unit === "pieces" ? 1 : 0.01}
                      step={aid.unit === "pieces" ? 1 : 0.01}
                      disabled={!checked}
                      value={amounts[id] ?? ""}
                      onChange={(e) => {
                        setAmounts((a) => ({ ...a, [id]: e.target.value }))
                        if (error) {
                          setErrors(({ [`needs.${id}`]: _, ...rest }) => rest)
                        }
                      }}
                      aria-label={`Estimated ${aid.name.toLowerCase()} (${aid.unit})`}
                      aria-invalid={!!error}
                      className="sm:max-w-48"
                    />
                    {aid.unit === "pieces" && (
                      <span className="text-sm text-muted-foreground">
                        pieces
                      </span>
                    )}
                  </div>
                  {error && (
                    <FieldError className="col-span-full">{error}</FieldError>
                  )}
                </div>
              )
            })}
            {errors.needs && <FieldError>{errors.needs}</FieldError>}
          </fieldset>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send request"}
        </Button>
      </div>
    </form>
  )
}
