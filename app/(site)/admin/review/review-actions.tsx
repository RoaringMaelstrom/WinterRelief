"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { AlertCircleIcon, CheckIcon, XIcon } from "lucide-react"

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
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { ApiError, apiFetch } from "@/lib/api"
import { formatPlace } from "@/lib/format"
import { RELIEF_LABEL, RELIEF_TYPES } from "@/lib/relief"
import type { ReliefType, ReviewItem } from "@/lib/types"

type Decision = "approve" | "reject"

const WHAT: Record<ReviewItem["kind"], string> = {
  location_request: "location request",
  pledge: "pledge",
  donation: "donation",
  upgrade_request: "upgrade request",
  volunteer_request: "volunteer request",
}

const APPROVAL_EFFECT: Record<ReviewItem["kind"], string> = {
  location_request: "The area will be added to the public needs list.",
  pledge: "It will count toward the fund or the area's need.",
  donation: "It will count toward the area's need, if one is named.",
  upgrade_request: "The person becomes a volunteer.",
  volunteer_request: "The volunteer must then confirm before they are counted.",
}

function subjectOf(item: ReviewItem): string {
  switch (item.kind) {
    case "location_request":
    case "volunteer_request":
      return formatPlace(item.details)
    case "pledge":
      return `৳${item.details.amount.toLocaleString("en-IN")} for ${item.details.aid_type ?? "the general fund"}`
    case "donation":
      return `${item.details.quantity} ${item.details.aid_type.toLowerCase()}`
    case "upgrade_request":
      return item.details.email
  }
}

export function ReviewActions({ item }: { item: ReviewItem }) {
  const [decision, setDecision] = useState<Decision | null>(null)
  const blocked =
    item.kind === "location_request"
      ? item.details.already_listed
      : item.kind === "volunteer_request"
        ? item.details.date_passed
        : false

  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => setDecision("approve")} disabled={blocked}>
        <CheckIcon data-icon="inline-start" aria-hidden />
        Approve
      </Button>
      <Button variant="destructive" onClick={() => setDecision("reject")}>
        <XIcon data-icon="inline-start" aria-hidden />
        Reject
      </Button>
      <Dialog
        open={decision !== null}
        onOpenChange={(open) => {
          if (!open) setDecision(null)
        }}
      >
        {decision && (
          <DecisionDialog
            key={decision}
            item={item}
            decision={decision}
            onDone={() => setDecision(null)}
          />
        )}
      </Dialog>
    </div>
  )
}

function DecisionDialog({
  item,
  decision,
  onDone,
}: {
  item: ReviewItem
  decision: Decision
  onDone: () => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [remark, setRemark] = useState("")
  const [relief, setRelief] = useState<ReliefType>(
    item.kind === "location_request" ? item.details.relief_type : "winter"
  )
  const [estimates, setEstimates] = useState<Record<number, string>>(() =>
    item.kind === "location_request"
      ? Object.fromEntries(
          item.details.needs.map((n) => [
            n.aid_type_id,
            String(n.estimated_amount),
          ])
        )
      : {}
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  const approving = decision === "approve"
  const editEstimates = approving && item.kind === "location_request"

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    if (!approving && !remark.trim()) {
      setErrors({ remark: "Give a reason for rejecting." })
      return
    }
    const body: Record<string, unknown> = { decision, remark: remark.trim() }
    if (editEstimates && item.kind === "location_request") {
      body.relief_type = relief
      body.estimates = item.details.needs.map((n) => ({
        aid_type_id: n.aid_type_id,
        estimated_amount: Number(estimates[n.aid_type_id]),
      }))
    }

    startTransition(async () => {
      try {
        await apiFetch(`/api/review/${item.kind}/${item.id}`, {
          method: "POST",
          json: body,
        })
        onDone()
        router.refresh()
      } catch (err) {
        if (err instanceof ApiError) {
          setErrors(err.fields)
          setFormError(err.message)
          // Someone else may have decided it: refresh the list behind the dialog.
          if (err.status === 409) router.refresh()
        } else {
          setFormError("Something went wrong. Please try again.")
        }
      }
    })
  }

  const what = WHAT[item.kind]
  const subject = subjectOf(item)

  return (
    <DialogContent className="sm:max-w-md">
      <form onSubmit={submit} noValidate className="grid gap-4">
        <DialogHeader>
          <DialogTitle>
            {approving ? "Approve" : "Reject"} this {what}?
          </DialogTitle>
          <DialogDescription>
            {subject} · from {item.submitter_name}.{" "}
            {approving ? APPROVAL_EFFECT[item.kind] : "This can't be undone."}
          </DialogDescription>
        </DialogHeader>

        {formError && (
          <Alert variant="destructive">
            <AlertCircleIcon aria-hidden />
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        <FieldGroup>
          {editEstimates && item.kind === "location_request" && (
            <Field>
              <FieldLabel htmlFor="relief_type">Relief type</FieldLabel>
              <NativeSelect
                id="relief_type"
                className="w-full"
                value={relief}
                onChange={(e) => setRelief(e.target.value as ReliefType)}
              >
                {RELIEF_TYPES.map((type) => (
                  <NativeSelectOption key={type} value={type}>
                    {RELIEF_LABEL[type]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {errors.relief_type && <FieldError>{errors.relief_type}</FieldError>}
            </Field>
          )}

          {editEstimates && item.kind === "location_request" && (
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-2 text-sm font-medium">
                Estimated need (adjust if needed)
              </legend>
              {item.details.needs.map((need) => {
                const error = errors[`estimates.${need.aid_type_id}`]
                return (
                  <Field
                    key={need.aid_type_id}
                    orientation="horizontal"
                    data-invalid={!!error}
                  >
                    <FieldLabel
                      htmlFor={`estimate-${need.aid_type_id}`}
                      className="w-24 shrink-0"
                    >
                      {need.name}
                    </FieldLabel>
                    <div className="flex flex-1 flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <Input
                          id={`estimate-${need.aid_type_id}`}
                          type="number"
                          inputMode="decimal"
                          min={need.unit === "pieces" ? 1 : 0.01}
                          step={need.unit === "pieces" ? 1 : 0.01}
                          value={estimates[need.aid_type_id] ?? ""}
                          onChange={(e) =>
                            setEstimates((s) => ({
                              ...s,
                              [need.aid_type_id]: e.target.value,
                            }))
                          }
                          aria-invalid={!!error}
                        />
                        <span className="w-12 text-sm text-muted-foreground">
                          {need.unit === "taka" ? "taka" : "pieces"}
                        </span>
                      </div>
                      {error && <FieldError>{error}</FieldError>}
                    </div>
                  </Field>
                )
              })}
              {errors.estimates && <FieldError>{errors.estimates}</FieldError>}
            </fieldset>
          )}

          <Field data-invalid={!!errors.remark}>
            <FieldLabel htmlFor="remark">
              {approving ? "Remark (optional)" : "Reason for rejecting"}
            </FieldLabel>
            <Textarea
              id="remark"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              maxLength={500}
              rows={3}
              aria-invalid={!!errors.remark}
              placeholder={
                approving
                  ? "e.g. Verified with the union parishad"
                  : "e.g. This area is already covered by another listing"
              }
            />
            {errors.remark ? (
              <FieldError>{errors.remark}</FieldError>
            ) : (
              <FieldDescription>The submitter sees this note.</FieldDescription>
            )}
          </Field>
        </FieldGroup>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={approving ? "default" : "destructive"}
            disabled={pending}
          >
            {pending ? "Saving…" : approving ? "Approve" : "Reject"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
