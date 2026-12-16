import type { Metadata } from "next"

import { PageHeader, PageShell } from "@/components/page-header"
import { apiGet, requireUser } from "@/lib/server-api"
import type { AidType, Geo } from "@/lib/types"
import { LocationRequestForm } from "./location-request-form"

export const metadata: Metadata = { title: "Request an area in need" }

export default async function LocationRequestPage() {
  await requireUser("/locations/request")
  const [geo, aidTypes] = await Promise.all([
    apiGet<Geo>("/api/geo"),
    apiGet<AidType[]>("/api/aid-types"),
  ])

  return (
    <PageShell className="max-w-3xl">
      <PageHeader
        title="Request an area in need"
        description="Tell us where people are struggling with cold or floods and what they need. An admin checks every request before the area is added to the public list, and may adjust the relief type and estimates."
      />
      <LocationRequestForm geo={geo} aidTypes={aidTypes} />
    </PageShell>
  )
}
