import type { Metadata } from "next"
import Link from "next/link"
import { HandCoinsIcon, SearchXIcon } from "lucide-react"

import { buttonVariants, Button } from "@/components/ui/button"
import {
  Field,
  FieldLabel,
} from "@/components/ui/field"
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { LocationCard } from "@/components/location-card"
import { EmptyState, PageHeader, PageShell } from "@/components/page-header"
import { formatNumber, formatTaka } from "@/lib/format"
import { isReliefType, RELIEF_LABEL, RELIEF_TYPES } from "@/lib/relief"
import { apiGet } from "@/lib/server-api"
import type { AidType, DistrictOption, Location } from "@/lib/types"

export const metadata: Metadata = { title: "Aid needs list" }

type SearchParams = { [key: string]: string | string[] | undefined }

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? ""
}

export default async function LocationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const relief = isReliefType(first(params.relief)) ? first(params.relief) : ""
  const district = first(params.district)
  const aidType = /^\d+$/.test(first(params.aid_type)) ? first(params.aid_type) : ""
  const sort = first(params.sort) === "newest" ? "newest" : "remaining"

  const query = new URLSearchParams({ sort })
  if (relief) query.set("relief", relief)
  if (district) query.set("district", district)
  if (aidType) query.set("aid_type", aidType)

  const [locations, districts, aidTypes, fund] = await Promise.all([
    apiGet<Location[]>(`/api/locations?${query}`),
    apiGet<DistrictOption[]>("/api/locations/districts"),
    apiGet<AidType[]>("/api/aid-types"),
    apiGet<{ total: number }>("/api/general-fund"),
  ])
  const filtered = !!(relief || district || aidType)
  const filteredAid = aidTypes.find((a) => String(a.aid_type_id) === aidType)?.name

  return (
    <PageShell>
      <PageHeader
        title="Aid needs list"
        description="Every approved area, tagged winter relief, flood relief or both, with what it needs, what has been received and what remains. Only contributions an admin has approved are counted."
        actions={
          <Link href="/locations/request" className={buttonVariants({ variant: "outline" })}>
            Request a new area
          </Link>
        }
      />

      <aside
        aria-label="General fund"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-accent/50 p-4"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
            <HandCoinsIcon className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-sm text-muted-foreground">
              General fund (approved pledges, kept separate from the areas below)
            </p>
            <p className="text-xl font-semibold tabular-nums">
              {formatTaka(fund.total)}
            </p>
          </div>
        </div>
        <Link href="/pledge" className={buttonVariants()}>
          Pledge to the fund
        </Link>
      </aside>

      <form method="get" className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field>
          <FieldLabel htmlFor="relief">Relief type</FieldLabel>
          <NativeSelect id="relief" name="relief" defaultValue={relief} className="w-full">
            <NativeSelectOption value="">All relief types</NativeSelectOption>
            {RELIEF_TYPES.filter((t) => t !== "both").map((type) => (
              <NativeSelectOption key={type} value={type}>
                {RELIEF_LABEL[type]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="district">District</FieldLabel>
          <NativeSelect id="district" name="district" defaultValue={district} className="w-full">
            <NativeSelectOption value="">All districts</NativeSelectOption>
            {districts.map((d) => (
              <NativeSelectOption key={`${d.division}-${d.district}`} value={d.district}>
                {d.district}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="aid_type">Aid type</FieldLabel>
          <NativeSelect id="aid_type" name="aid_type" defaultValue={aidType} className="w-full">
            <NativeSelectOption value="">All aid types</NativeSelectOption>
            {aidTypes.map((a) => (
              <NativeSelectOption key={a.aid_type_id} value={String(a.aid_type_id)}>
                {a.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="sort">Sort by</FieldLabel>
          <NativeSelect id="sort" name="sort" defaultValue={sort} className="w-full">
            <NativeSelectOption value="remaining">Largest remaining need</NativeSelectOption>
            <NativeSelectOption value="newest">Newest listed</NativeSelectOption>
          </NativeSelect>
        </Field>
        <div className="flex items-end gap-2">
          <Button type="submit" className="flex-1">
            Apply
          </Button>
          {filtered && (
            <Link href="/locations" className={buttonVariants({ variant: "outline" })}>
              Reset
            </Link>
          )}
        </div>
      </form>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {formatNumber(locations.length)}{" "}
        {locations.length === 1 ? "area" : "areas"}
        {filtered ? " match your filters" : " listed"}.
        {relief && relief !== "both" && " Areas that need both kinds of relief are included."}
      </p>

      {locations.length === 0 ? (
        <EmptyState>
          <SearchXIcon className="size-6" aria-hidden />
          <p>No areas match these filters.</p>
          <Link href="/locations" className={buttonVariants({ variant: "outline" })}>
            Show every area
          </Link>
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {locations.map((location) => (
            <li key={location.location_id}>
              <LocationCard location={location} filteredAid={filteredAid} />
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  )
}
