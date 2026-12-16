import type { Metadata } from "next"

import { PageHeader, PageShell } from "@/components/page-header"
import { apiGet, requireUser } from "@/lib/server-api"
import type { AidType, Location } from "@/lib/types"
import { PledgeForm } from "./pledge-form"

export const metadata: Metadata = { title: "Pledge money" }

export default async function PledgePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  await requireUser("/pledge")
  const params = await searchParams
  const [locations, aidTypes] = await Promise.all([
    apiGet<Location[]>("/api/locations?sort=newest"),
    apiGet<AidType[]>("/api/aid-types"),
  ])
  const location = typeof params.location === "string" ? params.location : ""

  return (
    <PageShell className="max-w-2xl">
      <PageHeader
        title="Pledge money"
        description="A pledge is a recorded promise: no payment is taken online. Give to the general fund, or choose food, shelter or medicine for a listed area. It counts once an admin approves it."
      />
      <PledgeForm
        locations={locations}
        moneyAidTypes={aidTypes.filter((a) => a.unit === "taka")}
        defaultLocationId={location}
      />
    </PageShell>
  )
}
