import type { Metadata } from "next"

import { PageHeader, PageShell } from "@/components/page-header"
import { apiGet, requireUser } from "@/lib/server-api"
import type { AidType, Location } from "@/lib/types"
import { DonationForm } from "./donation-form"

export const metadata: Metadata = { title: "Donate clothes or blankets" }

export default async function DonatePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  await requireUser("/donate")
  const params = await searchParams
  const [locations, aidTypes] = await Promise.all([
    apiGet<Location[]>("/api/locations?sort=newest"),
    apiGet<AidType[]>("/api/aid-types"),
  ])
  const location = typeof params.location === "string" ? params.location : ""

  return (
    <PageShell className="max-w-2xl">
      <PageHeader
        title="Donate clothes or blankets"
        description="Offer warm clothes or blankets, counted in whole pieces. Name an area to count toward its need, and add a short note. An admin approves the donation before it counts."
      />
      <DonationForm
        locations={locations}
        goodsAidTypes={aidTypes.filter((a) => a.unit === "pieces")}
        defaultLocationId={location}
      />
    </PageShell>
  )
}
