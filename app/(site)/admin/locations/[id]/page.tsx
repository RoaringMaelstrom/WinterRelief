import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { NoAccess } from "@/components/no-access"
import { PageHeader, PageShell } from "@/components/page-header"
import { apiGet, hasRole, requireUser } from "@/lib/server-api"
import type { AidType, Location } from "@/lib/types"
import { LocationEditor } from "./location-editor"

export const metadata: Metadata = { title: "Edit area" }

export default async function EditLocationPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!/^\d+$/.test(id)) notFound()
  const user = await requireUser(`/admin/locations/${id}`)
  if (!hasRole(user, "admin")) {
    return <NoAccess message="Only admins update an area's estimates." />
  }
  const [location, aidTypes] = await Promise.all([
    apiGet<Location>(`/api/locations/${id}`),
    apiGet<AidType[]>("/api/aid-types"),
  ])

  return (
    <PageShell className="max-w-2xl">
      <Link
        href={`/locations/${location.location_id}`}
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        ← {location.area}
      </Link>
      <PageHeader
        title={`Edit ${location.area}`}
        description="Change the kind of relief or the estimated need. Totals are never edited: amounts received come only from approved contributions."
      />
      <LocationEditor location={location} aidTypes={aidTypes} />
    </PageShell>
  )
}
