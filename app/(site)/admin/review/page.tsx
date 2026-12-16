import type { Metadata } from "next"
import Link from "next/link"
import {
  CalendarCheckIcon,
  HandCoinsIcon,
  MapPinPlusIcon,
  ShirtIcon,
  UserCheckIcon,
  type LucideIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { NoAccess } from "@/components/no-access"
import { EmptyState, PageHeader, PageShell } from "@/components/page-header"
import { ReliefBadge } from "@/components/relief-badge"
import {
  formatAmount,
  formatDate,
  formatDateTime,
  formatHours,
  formatNumber,
  formatPlace,
  formatTaka,
} from "@/lib/format"
import { apiGet, hasRole, requireUser } from "@/lib/server-api"
import type { ReviewItem, ReviewKind, ReviewQueue } from "@/lib/types"
import { ReviewActions } from "./review-actions"

export const metadata: Metadata = { title: "Review queue" }

const KINDS: { kind: ReviewKind; label: string; singular: string; icon: LucideIcon }[] = [
  { kind: "location_request", label: "Location requests", singular: "Location request", icon: MapPinPlusIcon },
  { kind: "pledge", label: "Pledges", singular: "Pledge", icon: HandCoinsIcon },
  { kind: "donation", label: "Donations", singular: "Donation", icon: ShirtIcon },
  { kind: "upgrade_request", label: "Upgrade requests", singular: "Upgrade request", icon: UserCheckIcon },
  { kind: "volunteer_request", label: "Volunteer requests", singular: "Volunteer request", icon: CalendarCheckIcon },
]

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const user = await requireUser("/admin/review")
  if (!hasRole(user, "admin")) {
    return <NoAccess message="Only admins review submissions." />
  }
  const [queue, params] = await Promise.all([
    apiGet<ReviewQueue>("/api/review/queue"),
    searchParams,
  ])
  const kind = KINDS.find((k) => k.kind === params.kind)?.kind
  const items = kind ? queue.items.filter((i) => i.kind === kind) : queue.items

  return (
    <PageShell>
      <PageHeader
        title="Review queue"
        description="Every pending pledge, donation, location request, upgrade request and volunteer request, oldest first. Nothing counts until it's approved. You can't review your own submissions, and a rejection needs a reason."
      />

      <nav aria-label="Filter by kind" className="flex flex-wrap gap-2">
        <FilterChip href="/admin/review" active={!kind} count={queue.items.length}>
          All
        </FilterChip>
        {KINDS.map((k) => (
          <FilterChip
            key={k.kind}
            href={`/admin/review?kind=${k.kind}`}
            active={kind === k.kind}
            count={queue.counts[k.kind] ?? 0}
          >
            {k.label}
          </FilterChip>
        ))}
      </nav>

      {items.length === 0 ? (
        <EmptyState>Nothing is waiting for review.</EmptyState>
      ) : (
        <ul className="grid gap-4">
          {items.map((item) => (
            <li key={`${item.kind}-${item.id}`}>
              <ReviewCard item={item} />
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  )
}

function FilterChip({
  href,
  active,
  count,
  children,
}: {
  href: string
  active: boolean
  count: number
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(buttonVariants({ variant: active ? "default" : "outline", size: "sm" }))}
    >
      {children}
      <span
        className={cn(
          "rounded-full px-1.5 text-xs tabular-nums",
          active ? "bg-primary-foreground/20" : "bg-muted"
        )}
      >
        {count}
      </span>
    </Link>
  )
}

function Needs({ needs }: { needs: { aid_type_id: number; name: string; unit: "pieces" | "taka"; estimated_amount: number }[] }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Aid requested">
      {needs.map((need) => (
        <li key={need.aid_type_id} className="rounded-md bg-muted px-2 py-1 text-xs">
          <span className="font-medium">{need.name}</span>{" "}
          {formatAmount(need.estimated_amount, need.unit)}
        </li>
      ))}
    </ul>
  )
}

function ReviewCard({ item }: { item: ReviewItem }) {
  const meta = KINDS.find((k) => k.kind === item.kind)!
  const Icon = meta.icon

  return (
    <Card className={cn(item.is_own && "opacity-75")}>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">
            <Icon data-icon="inline-start" aria-hidden />
            {meta.singular}
          </Badge>
          <span className="text-xs text-muted-foreground">
            #{item.id} · sent {formatDateTime(item.submitted_on)} by{" "}
            <span className="font-medium text-foreground">{item.submitter_name}</span>
          </span>
        </div>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          {item.kind === "location_request" && (
            <>
              {formatPlace(item.details)}
              <ReliefBadge type={item.details.relief_type} />
            </>
          )}
          {item.kind === "pledge" && (
            <>
              {formatTaka(item.details.amount)} to{" "}
              {item.details.aid_type ?? "the general fund"}
            </>
          )}
          {item.kind === "donation" && (
            <>
              {formatAmount(item.details.quantity, "pieces")} of{" "}
              {item.details.aid_type.toLowerCase()}
            </>
          )}
          {item.kind === "upgrade_request" && <>Wants to become a volunteer</>}
          {item.kind === "volunteer_request" && <>{formatPlace(item.details)}</>}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {item.kind === "location_request" && (
          <>
            <CardDescription>
              {formatNumber(item.details.people_affected)} people affected.{" "}
              {item.details.description}
            </CardDescription>
            <Needs needs={item.details.needs} />
            {item.details.already_listed && (
              <p className="text-sm text-destructive">
                This area is already on the list, so it can only be rejected.
              </p>
            )}
          </>
        )}
        {item.kind === "pledge" && (
          <CardDescription>
            {item.details.location ? (
              <>
                Named area:{" "}
                <Link
                  href={`/locations/${item.details.location.location_id}`}
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  {formatPlace(item.details.location)}
                </Link>
                . Approving it adds the amount to that area&apos;s{" "}
                {item.details.aid_type?.toLowerCase()} need.
              </>
            ) : item.details.aid_type ? (
              <>No area named, so it counts toward no area&apos;s need.</>
            ) : (
              <>Approving it adds the amount to the general fund.</>
            )}
          </CardDescription>
        )}
        {item.kind === "donation" && (
          <CardDescription>
            {item.details.location ? (
              <>
                Named area:{" "}
                <Link
                  href={`/locations/${item.details.location.location_id}`}
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  {formatPlace(item.details.location)}
                </Link>
                .{" "}
              </>
            ) : (
              <>No area named, so it counts toward no area&apos;s need. </>
            )}
            {item.details.note && <>Note: “{item.details.note}”</>}
          </CardDescription>
        )}
        {item.kind === "upgrade_request" && (
          <CardDescription>
            {item.details.email} · {item.details.phone} · member since{" "}
            {formatDate(item.details.member_since)}. Accepting changes their
            role from general user to volunteer.
          </CardDescription>
        )}
        {item.kind === "volunteer_request" && (
          <>
            <CardDescription>
              Wants to help on{" "}
              <span className="font-medium text-foreground">
                {formatDate(item.details.volunteer_date)}
              </span>{" "}
              for{" "}
              <span className="font-medium text-foreground">
                {formatHours(item.details.hours)}
              </span>
              . After you approve, they confirm or decline before they count.
            </CardDescription>
            {item.details.date_passed && (
              <p className="text-sm text-destructive">
                This date has already passed, so it can only be rejected.
              </p>
            )}
          </>
        )}
      </CardContent>
      <CardFooter className="border-t pt-(--card-spacing)">
        {item.is_own ? (
          <p className="text-sm text-muted-foreground">
            Your submission: another admin must decide.
          </p>
        ) : (
          <ReviewActions item={item} />
        )}
      </CardFooter>
    </Card>
  )
}
