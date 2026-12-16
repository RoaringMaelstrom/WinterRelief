import type { Metadata } from "next"
import Link from "next/link"
import { AwardIcon, BellRingIcon, CalendarCheckIcon } from "lucide-react"

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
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
import { EmptyState, PageHeader, PageShell } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import {
  formatDate,
  formatHours,
  formatPlace,
  todayInDhaka,
} from "@/lib/format"
import { apiGet, requireUser } from "@/lib/server-api"
import type { Location, VolunteerRequest } from "@/lib/types"
import { RequestActions } from "./request-actions"
import { VolunteerForm } from "./volunteer-form"

export const metadata: Metadata = { title: "Volunteering" }

/** Open = waiting for review, or approved/confirmed for a day that hasn't passed. */
function isOpen(r: VolunteerRequest): boolean {
  return (
    r.status === "pending" ||
    ((r.status === "approved" || r.status === "confirmed") && !r.date_passed)
  )
}

export default async function VolunteeringPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const user = await requireUser("/me/volunteering")

  if (user.role === "admin") {
    return (
      <NoAccess message="Admins review volunteer requests, so they can't send their own." />
    )
  }
  if (user.role === "general") {
    return (
      <PageShell className="max-w-2xl">
        <PageHeader
          title="Volunteer on the ground"
          description="Pick a listed area, a date and the hours you can give. Once an admin approves and you confirm, you join that area's volunteer count, and after the day you get a printable certificate."
        />
        <Card>
          <CardHeader>
            <CardTitle>You&apos;re not a volunteer yet</CardTitle>
            <CardDescription>
              Ask an admin to make you a volunteer from your account page.
              You keep everything else you can do now.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/me?tab=upgrade" className={buttonVariants()}>
              Go to my upgrade request
            </Link>
          </CardContent>
        </Card>
      </PageShell>
    )
  }

  const [locations, requests, params] = await Promise.all([
    apiGet<Location[]>("/api/locations?sort=newest"),
    apiGet<VolunteerRequest[]>("/api/me/volunteer-requests"),
    searchParams,
  ])
  const openLocationIds = requests.filter(isOpen).map((r) => r.location_id)
  const awaiting = requests.filter((r) => r.status === "approved" && !r.date_passed)
  const confirmed = requests.filter((r) => r.status === "confirmed")
  const preselect = typeof params.location === "string" ? params.location : ""

  return (
    <PageShell>
      <PageHeader
        title="Volunteering"
        description="Ask to help at a listed area. An admin approves or rejects each request; after approval you confirm or decline it. Only confirmed days count toward an area's volunteers."
        actions={
          <Link
            href="/me/certificates"
            className={buttonVariants({ variant: "outline" })}
          >
            <AwardIcon data-icon="inline-start" aria-hidden />
            My certificates
          </Link>
        }
      />

      {awaiting.length > 0 && (
        <Alert>
          <BellRingIcon aria-hidden />
          <AlertTitle>
            {awaiting.length === 1
              ? "1 request is waiting for your answer"
              : `${awaiting.length} requests are waiting for your answer`}
          </AlertTitle>
          <AlertDescription>
            An admin approved {awaiting.length === 1 ? "it" : "them"}. Confirm
            to join the area&apos;s volunteers, or decline if you can no longer
            make it.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheckIcon className="size-4 text-primary" aria-hidden />
              Ask to volunteer
            </CardTitle>
            <CardDescription>
              You can have one open request per area: pending, or approved and
              confirmed for a day that hasn&apos;t passed yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {locations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No areas are listed yet. Check back soon.
              </p>
            ) : (
              <VolunteerForm
                locations={locations}
                activeLocationIds={openLocationIds}
                today={todayInDhaka()}
                defaultLocationId={preselect}
              />
            )}
          </CardContent>
        </Card>

        <section className="flex flex-col gap-3" aria-labelledby="confirmed">
          <h2 id="confirmed" className="text-lg font-semibold tracking-tight">
            Areas I&apos;ve confirmed
          </h2>
          {confirmed.length === 0 ? (
            <EmptyState>
              Once you confirm an approved request, the area shows up here.
            </EmptyState>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {confirmed.map((r) => (
                <li key={r.join_id}>
                  <Card size="sm" className="h-full">
                    <CardHeader>
                      <CardTitle>{r.area}</CardTitle>
                      <CardDescription>
                        {r.district}, {r.division}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-2">
                      <p>
                        {formatDate(r.volunteer_date)} · {formatHours(r.hours)}
                      </p>
                      {r.certificate_id ? (
                        <Link
                          href={`/me/certificates/${r.certificate_id}`}
                          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                        >
                          View certificate
                        </Link>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          {r.date_passed
                            ? "Certificate on its way"
                            : "Certificate after the day"}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="all-requests">
        <h2 id="all-requests" className="text-lg font-semibold tracking-tight">
          All my requests
        </h2>
        {requests.length === 0 ? (
          <EmptyState>You haven&apos;t asked to volunteer yet.</EmptyState>
        ) : (
          <div className="rounded-xl ring-1 ring-foreground/10">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Area</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Note / next step</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((r) => {
                  const canAnswer = r.status === "approved" && !r.date_passed
                  return (
                    <TableRow key={r.join_id}>
                      <TableCell className="font-medium whitespace-normal">
                        {formatPlace(r)}
                      </TableCell>
                      <TableCell>{formatDate(r.volunteer_date)}</TableCell>
                      <TableCell>{r.hours}</TableCell>
                      <TableCell>
                        <StatusBadge
                          status={r.status}
                          approvedLabel={canAnswer ? "Approved: your answer" : undefined}
                        />
                      </TableCell>
                      <TableCell className="max-w-64 whitespace-normal text-muted-foreground">
                        {canAnswer ? (
                          <RequestActions joinId={r.join_id} />
                        ) : r.status === "approved" ? (
                          "The day passed before you confirmed."
                        ) : (
                          (r.remark ?? "—")
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </PageShell>
  )
}
