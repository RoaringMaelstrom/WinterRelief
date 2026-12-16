import type { Metadata } from "next"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { NoAccess } from "@/components/no-access"
import { PageHeader, PageShell } from "@/components/page-header"
import { ReliefBadge } from "@/components/relief-badge"
import { PrintButton } from "@/components/print-button"
import {
  formatAmount,
  formatNumber,
  formatPercent,
  formatPlace,
  formatTaka,
} from "@/lib/format"
import { apiGet, hasRole, requireUser } from "@/lib/server-api"
import type { ReliefReport, ReportAidRow } from "@/lib/types"

export const metadata: Metadata = { title: "Relief summary report" }

const KIND_LABEL = {
  location_request: "Location requests",
  pledge: "Pledges",
  donation: "Donations",
  upgrade_request: "Upgrade requests",
  volunteer_request: "Volunteer requests",
} as const

function groupByDistrict(rows: ReportAidRow[]) {
  const groups = new Map<string, ReportAidRow[]>()
  for (const row of rows) {
    const key = `${row.district}|${row.relief_type}`
    groups.set(key, [...(groups.get(key) ?? []), row])
  }
  return [...groups.entries()]
}

export default async function ReportPage() {
  const user = await requireUser("/admin/report")
  if (!hasRole(user, "admin")) {
    return <NoAccess message="Only admins see the relief summary report." />
  }
  const report = await apiGet<ReliefReport>("/api/reports/summary")
  const groups = groupByDistrict(report.by_aid)

  return (
    <PageShell>
      <PageHeader
        title="Relief summary report"
        description="Needed, received and remaining by district and aid type, counting approved contributions only. Volunteers are confirmed ones."
        actions={<PrintButton />}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Card size="sm">
          <CardHeader>
            <CardDescription>General fund (approved, unassigned pledges)</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{formatTaka(report.general_fund)}</CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Approved but not tied to an area&apos;s need</CardDescription>
          </CardHeader>
          <CardContent>
            {report.unallocated.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing unallocated.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {report.unallocated.map((u) => (
                  <li key={u.aid_type} className="rounded-md bg-muted px-2 py-1 text-sm">
                    <span className="font-medium">{u.aid_type}</span> {formatAmount(u.total, u.unit)}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="by-district">
        <h2 id="by-district" className="text-lg font-semibold tracking-tight">
          By district and aid type
        </h2>
        {groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">No areas are listed yet.</p>
        ) : (
          <div className="rounded-xl ring-1 ring-foreground/10">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>District</TableHead>
                  <TableHead>Aid type</TableHead>
                  <TableHead className="text-right">Areas</TableHead>
                  <TableHead className="text-right">Needed</TableHead>
                  <TableHead className="text-right">Received</TableHead>
                  <TableHead className="text-right">Remaining</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.flatMap(([key, rows]) =>
                  rows.map((row, i) => (
                    <TableRow key={`${key}-${row.aid_type_id}`}>
                      <TableCell className="font-medium">
                        {i === 0 && (
                          <span className="flex flex-wrap items-center gap-2">
                            {row.district}
                            <ReliefBadge type={row.relief_type} />
                          </span>
                        )}
                      </TableCell>
                      <TableCell>{row.aid_type}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.locations}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatAmount(row.needed, row.unit)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatAmount(row.received, row.unit)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.remaining <= 0 ? "Met" : formatAmount(row.remaining, row.unit)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-3" aria-labelledby="top-need">
          <h2 id="top-need" className="text-lg font-semibold tracking-tight">
            Areas with the most unmet need
          </h2>
          <ol className="flex flex-col gap-2">
            {report.top_locations.map((l, i) => (
              <li key={l.location_id} className="flex items-center gap-3 rounded-lg border p-3">
                <span className="grid size-7 place-items-center rounded-full bg-muted text-sm font-medium tabular-nums">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/locations/${l.location_id}`}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {formatPlace(l)}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {l.open_needs} open {l.open_needs === 1 ? "need" : "needs"} ·{" "}
                    {formatPercent(l.unmet_share)} unmet on average
                  </p>
                </div>
                <ReliefBadge type={l.relief_type} />
              </li>
            ))}
          </ol>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="volunteers">
          <h2 id="volunteers" className="text-lg font-semibold tracking-tight">
            Confirmed volunteers by district
          </h2>
          {report.volunteers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No confirmed volunteers yet.</p>
          ) : (
            <div className="rounded-xl ring-1 ring-foreground/10">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>District</TableHead>
                    <TableHead>Relief</TableHead>
                    <TableHead className="text-right">Volunteers</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.volunteers.map((v) => (
                    <TableRow key={`${v.district}-${v.relief_type}`}>
                      <TableCell className="font-medium">{v.district}</TableCell>
                      <TableCell>
                        <ReliefBadge type={v.relief_type} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(v.volunteers)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="statuses">
        <h2 id="statuses" className="text-lg font-semibold tracking-tight">
          Submissions by status
        </h2>
        <div className="rounded-xl ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kind</TableHead>
                <TableHead className="text-right">Pending</TableHead>
                <TableHead className="text-right">Approved</TableHead>
                <TableHead className="text-right">Rejected</TableHead>
                <TableHead className="text-right">Withdrawn</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).map((kind) => {
                const c = report.status_counts[kind]
                return (
                  <TableRow key={kind}>
                    <TableCell className="font-medium">{KIND_LABEL[kind]}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.pending}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.approved}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.rejected}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.withdrawn}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
        <p className="text-xs text-muted-foreground">
          For volunteer requests, “approved” includes the ones a volunteer has
          since confirmed or declined.
        </p>
      </section>
    </PageShell>
  )
}
