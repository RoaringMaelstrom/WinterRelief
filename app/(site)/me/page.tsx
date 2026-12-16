import type { Metadata } from "next"
import Link from "next/link"
import {
  AwardIcon,
  CalendarCheckIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  FileBarChartIcon,
  HandCoinsIcon,
  MapPinPlusIcon,
  ShirtIcon,
  UsersIcon,
} from "lucide-react"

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
import { cn } from "@/lib/utils"
import { EmptyState, PageHeader, PageShell } from "@/components/page-header"
import { ReliefBadge } from "@/components/relief-badge"
import { StatusBadge } from "@/components/status-badge"
import {
  formatAmount,
  formatDateTime,
  formatNumber,
  formatPlace,
  formatTaka,
} from "@/lib/format"
import { apiGet, requireUser } from "@/lib/server-api"
import type {
  AccountOverview,
  Donation,
  LocationRequest,
  Pledge,
  Role,
  UpgradeRequest,
} from "@/lib/types"
import { UpgradeRequestButton } from "./upgrade-request-button"

export const metadata: Metadata = { title: "My account" }

const TABS = [
  { key: "locations", label: "Location requests" },
  { key: "pledges", label: "Pledges" },
  { key: "donations", label: "Donations" },
  { key: "upgrade", label: "Volunteer upgrade" },
] as const
type Tab = (typeof TABS)[number]["key"]

const SUBMITTED: Record<string, string> = {
  location: "Your location request was sent",
  pledge: "Your pledge was recorded",
  donation: "Your donation was recorded",
  upgrade: "Your upgrade request was sent",
}

const ROLE_SUMMARY: Record<Role, string> = {
  general:
    "You can pledge, donate and request new areas. Ask to become a volunteer to help on the ground too.",
  volunteer:
    "You can pledge, donate, request new areas and volunteer at listed areas.",
  admin:
    "You review submissions, keep the needs list up to date and manage accounts. You can also pledge, donate and request areas, but you can't review your own or volunteer.",
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  await requireUser("/me")
  const params = await searchParams
  const tab: Tab =
    TABS.find((t) => t.key === params.tab)?.key ?? "locations"
  const submitted =
    typeof params.submitted === "string" ? SUBMITTED[params.submitted] : undefined

  const [{ user, new_certificates }, upgrades] = await Promise.all([
    apiGet<AccountOverview>("/api/me"),
    apiGet<UpgradeRequest[]>("/api/me/upgrade-requests"),
  ])

  return (
    <PageShell>
      <PageHeader
        title={`Hi, ${user.name.split(" ")[0]}`}
        description={ROLE_SUMMARY[user.role]}
        actions={
          <>
            <Link href="/pledge" className={buttonVariants()}>
              <HandCoinsIcon data-icon="inline-start" aria-hidden />
              Pledge
            </Link>
            <Link href="/donate" className={buttonVariants({ variant: "outline" })}>
              <ShirtIcon data-icon="inline-start" aria-hidden />
              Donate
            </Link>
            <Link
              href="/locations/request"
              className={buttonVariants({ variant: "outline" })}
            >
              <MapPinPlusIcon data-icon="inline-start" aria-hidden />
              Request an area
            </Link>
          </>
        }
      />

      {submitted && (
        <Alert>
          <CheckCircle2Icon aria-hidden />
          <AlertTitle>{submitted}</AlertTitle>
          <AlertDescription>
            It stays pending until an admin reviews it, and counts only once
            approved. You&apos;ll see the decision below.
          </AlertDescription>
        </Alert>
      )}

      {new_certificates > 0 && (
        <Alert>
          <AwardIcon aria-hidden />
          <AlertTitle>
            You&apos;ve earned {new_certificates} new{" "}
            {new_certificates === 1 ? "certificate" : "certificates"}
          </AlertTitle>
          <AlertDescription>
            Thank you for volunteering.{" "}
            <Link href="/me/certificates" className="underline">
              View and print them
            </Link>
            .
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader>
            <CardTitle>Your details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
              <dt className="text-muted-foreground">Name</dt>
              <dd className="font-medium">{user.name}</dd>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="truncate">{user.email}</dd>
              <dt className="text-muted-foreground">Mobile</dt>
              <dd>{user.phone}</dd>
            </dl>
          </CardContent>
        </Card>
        <RoleCard role={user.role} upgrades={upgrades} />
      </div>

      <section className="flex flex-col gap-4" aria-labelledby="my-submissions">
        <div className="flex flex-col gap-1">
          <h2 id="my-submissions" className="text-xl font-semibold tracking-tight">
            My submissions
          </h2>
          <p className="text-sm text-muted-foreground">
            Everything you sent, newest first, with its status.
          </p>
        </div>
        <nav aria-label="Kind of submission" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/me?tab=${t.key}`}
              aria-current={tab === t.key ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: tab === t.key ? "default" : "outline", size: "sm" })
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        {tab === "locations" && <LocationRequests />}
        {tab === "pledges" && <Pledges />}
        {tab === "donations" && <Donations />}
        {tab === "upgrade" && <Upgrades requests={upgrades} role={user.role} />}
      </section>
    </PageShell>
  )
}

/* ------------------------------------------------------------ Role card */

function RoleCard({ role, upgrades }: { role: Role; upgrades: UpgradeRequest[] }) {
  if (role === "general") {
    const latest = upgrades[0]
    const pending = latest?.status === "pending"
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarCheckIcon className="size-4 text-primary" aria-hidden />
            Help on the ground
          </CardTitle>
          <CardDescription>
            Volunteers pick a listed area, a date and the hours they can give,
            then get a printable certificate after the day. An admin must accept
            you as a volunteer first.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {pending ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status="pending" />
              <span className="text-sm text-muted-foreground">
                Your request was sent {formatDateTime(latest.submitted_on)}.
              </span>
            </div>
          ) : (
            <>
              {latest?.status === "rejected" && (
                <p className="rounded-md border-l-2 border-border bg-muted/50 px-3 py-2 text-sm">
                  <span className="font-medium">Your last request was rejected: </span>
                  {latest.remark}
                </p>
              )}
              <UpgradeRequestButton again={latest?.status === "rejected"} />
            </>
          )}
        </CardContent>
      </Card>
    )
  }
  if (role === "volunteer") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarCheckIcon className="size-4 text-primary" aria-hidden />
            Volunteering
          </CardTitle>
          <CardDescription>
            Ask to help at a listed area, confirm approved days, and print your
            certificates.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Link href="/me/volunteering" className={buttonVariants()}>
            My volunteering
          </Link>
          <Link
            href="/me/certificates"
            className={buttonVariants({ variant: "outline" })}
          >
            <AwardIcon data-icon="inline-start" aria-hidden />
            Certificates
          </Link>
        </CardContent>
      </Card>
    )
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardCheckIcon className="size-4 text-primary" aria-hidden />
          Admin tools
        </CardTitle>
        <CardDescription>
          Check pending submissions before they count, keep the needs list up
          to date, and manage accounts.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Link href="/admin/review" className={buttonVariants()}>
          Review queue
        </Link>
        <Link href="/admin/users" className={buttonVariants({ variant: "outline" })}>
          <UsersIcon data-icon="inline-start" aria-hidden />
          Users
        </Link>
        <Link href="/admin/report" className={buttonVariants({ variant: "outline" })}>
          <FileBarChartIcon data-icon="inline-start" aria-hidden />
          Report
        </Link>
      </CardContent>
    </Card>
  )
}

/* ----------------------------------------------------------- Submissions */

async function LocationRequests() {
  const requests = await apiGet<LocationRequest[]>("/api/me/location-requests")
  if (requests.length === 0) {
    return (
      <EmptyState>
        <p>You haven&apos;t requested an area yet.</p>
        <Link href="/locations/request" className={buttonVariants({ variant: "outline" })}>
          Request an area in need
        </Link>
      </EmptyState>
    )
  }
  return (
    <ul className="grid gap-3">
      {requests.map((request) => (
        <li key={request.request_id}>
          <Card size="sm">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col gap-1">
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    {formatPlace(request)}
                    <ReliefBadge type={request.relief_type} />
                  </CardTitle>
                  <CardDescription>
                    Sent {formatDateTime(request.submitted_on)} ·{" "}
                    {formatNumber(request.people_affected)} people affected
                  </CardDescription>
                </div>
                <StatusBadge status={request.status} />
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="text-muted-foreground">{request.description}</p>
              <ul className="flex flex-wrap gap-2" aria-label="Aid requested">
                {request.needs.map((need) => (
                  <li key={need.aid_type_id} className="rounded-md bg-muted px-2 py-1 text-xs">
                    <span className="font-medium">{need.name}</span>{" "}
                    {formatAmount(need.estimated_amount, need.unit)}
                  </li>
                ))}
              </ul>
              {request.status === "approved" && request.location_id && (
                <p className="text-sm text-emerald-700 dark:text-emerald-300">
                  Approved: this area is now on the{" "}
                  <Link href={`/locations/${request.location_id}`} className="underline">
                    public needs list
                  </Link>
                  .
                </p>
              )}
              {request.remark && <ReviewerNote text={request.remark} />}
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  )
}

async function Pledges() {
  const pledges = await apiGet<Pledge[]>("/api/me/pledges")
  if (pledges.length === 0) {
    return (
      <EmptyState>
        <p>You haven&apos;t made a pledge yet.</p>
        <Link href="/pledge" className={buttonVariants({ variant: "outline" })}>
          Pledge money
        </Link>
      </EmptyState>
    )
  }
  return (
    <div className="rounded-xl ring-1 ring-foreground/10">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Amount</TableHead>
            <TableHead>For</TableHead>
            <TableHead>Sent</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Reviewer&apos;s note</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pledges.map((p) => (
            <TableRow key={p.pledge_id}>
              <TableCell className="font-medium tabular-nums">{formatTaka(p.amount)}</TableCell>
              <TableCell className="whitespace-normal">
                {p.aid_type ?? "General fund"}
                {p.area && p.district && p.division && (
                  <span className="block text-xs text-muted-foreground">
                    {formatPlace({ area: p.area, district: p.district, division: p.division })}
                  </span>
                )}
              </TableCell>
              <TableCell>{formatDateTime(p.submitted_on)}</TableCell>
              <TableCell>
                <StatusBadge status={p.status} />
              </TableCell>
              <TableCell className="max-w-64 whitespace-normal text-muted-foreground">
                {p.remark ?? "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

async function Donations() {
  const donations = await apiGet<Donation[]>("/api/me/donations")
  if (donations.length === 0) {
    return (
      <EmptyState>
        <p>You haven&apos;t donated clothes or blankets yet.</p>
        <Link href="/donate" className={buttonVariants({ variant: "outline" })}>
          Donate clothes or blankets
        </Link>
      </EmptyState>
    )
  }
  return (
    <div className="rounded-xl ring-1 ring-foreground/10">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Item</TableHead>
            <TableHead>Area</TableHead>
            <TableHead>Note</TableHead>
            <TableHead>Sent</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Reviewer&apos;s note</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {donations.map((d) => (
            <TableRow key={d.donation_id}>
              <TableCell className="font-medium whitespace-normal">
                {formatAmount(d.quantity, "pieces")} of {d.aid_type.toLowerCase()}
              </TableCell>
              <TableCell className="whitespace-normal">
                {d.area && d.district && d.division
                  ? formatPlace({ area: d.area, district: d.district, division: d.division })
                  : "No particular area"}
              </TableCell>
              <TableCell className="max-w-48 whitespace-normal text-muted-foreground">
                {d.note ?? "—"}
              </TableCell>
              <TableCell>{formatDateTime(d.submitted_on)}</TableCell>
              <TableCell>
                <StatusBadge status={d.status} />
              </TableCell>
              <TableCell className="max-w-64 whitespace-normal text-muted-foreground">
                {d.remark ?? "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function Upgrades({ requests, role }: { requests: UpgradeRequest[]; role: Role }) {
  if (requests.length === 0) {
    return (
      <EmptyState>
        {role === "general" ? (
          <>
            <p>You haven&apos;t asked to become a volunteer.</p>
            <UpgradeRequestButton />
          </>
        ) : (
          <p>Only general users send upgrade requests, and you haven&apos;t sent any.</p>
        )}
      </EmptyState>
    )
  }
  return (
    <ul className="grid gap-3">
      {requests.map((r) => (
        <li key={r.upgrade_id}>
          <Card size="sm">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Request to become a volunteer</CardTitle>
                <StatusBadge status={r.status} />
              </div>
              <CardDescription>
                Sent {formatDateTime(r.submitted_on)}
                {r.reviewed_on && ` · decided ${formatDateTime(r.reviewed_on)}`}
              </CardDescription>
            </CardHeader>
            {r.remark && (
              <CardContent>
                <ReviewerNote text={r.remark} />
              </CardContent>
            )}
          </Card>
        </li>
      ))}
    </ul>
  )
}

function ReviewerNote({ text }: { text: string }) {
  return (
    <p className="rounded-md border-l-2 border-border bg-muted/50 px-3 py-2 text-sm">
      <span className="font-medium">Reviewer&apos;s note: </span>
      {text}
    </p>
  )
}
