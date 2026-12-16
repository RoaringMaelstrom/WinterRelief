// Bangladesh groups digits in lakhs (1,00,000), the same as en-IN.
const numberFormat = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
})

const takaWithPaisa = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

// API dates/timestamps are server-local wall-clock values without a zone.
// Formatting them as UTC shows exactly those values, with no timezone drift.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

const longDateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
})

function asUtc(value: string): Date {
  const [datePart, timePart = "00:00:00"] = value.split(/[T ]/)
  return new Date(`${datePart}T${timePart}Z`)
}

export function formatNumber(value: number): string {
  return numberFormat.format(value)
}

/** ৳1,82,500 for whole amounts, ৳45,500.50 when there are paisa. */
export function formatTaka(value: number): string {
  const format = Number.isInteger(value) ? numberFormat : takaWithPaisa
  return `৳${format.format(value)}`
}

/** An amount with its unit: "1,500 pieces" or "৳2,00,000". */
export function formatAmount(value: number, unit: "pieces" | "taka"): string {
  return unit === "taka"
    ? formatTaka(value)
    : `${numberFormat.format(value)} ${value === 1 ? "piece" : "pieces"}`
}

export function formatHours(value: number): string {
  return `${numberFormat.format(value)} ${value === 1 ? "hour" : "hours"}`
}

/** "9 Dec 2026" from an ISO date or timestamp. */
export function formatDate(value: string): string {
  return dateFormat.format(asUtc(value))
}

/** "Wednesday, 9 December 2026". */
export function formatLongDate(value: string): string {
  return longDateFormat.format(asUtc(value))
}

/** "9 Dec 2026, 11:23 pm" from a server timestamp. */
export function formatDateTime(value: string): string {
  return dateTimeFormat.format(asUtc(value))
}

/** Today's date in Bangladesh as YYYY-MM-DD (for date inputs' `min`). */
export function todayInDhaka(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(
    new Date()
  )
}

/** "Char Jatrapur, Kurigram, Rangpur" */
export function formatPlace(place: {
  area: string
  district: string
  division: string
}): string {
  return `${place.area}, ${place.district}, ${place.division}`
}

/** A 0..1 share as a whole percentage, e.g. 0.452 -> "45%". */
export function formatPercent(share: number): string {
  return `${Math.round(share * 100)}%`
}
