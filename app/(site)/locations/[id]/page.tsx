import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  CalendarCheckIcon,
  HandCoinsIcon,
  PencilIcon,
  ShirtIcon,
  UsersIcon,
} from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { NeedProgress } from "@/components/need-progress"
import { PageShell } from "@/components/page-header"
import { ReliefBadge } from "@/components/relief-badge"
import { formatDate, formatNumber } from "@/lib/format"
import { RELIEF_LABEL } from "@/lib/relief"
import { apiGet, getCurrentUser } from "@/lib/server-api"
import type { Location } from "@/lib/types"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  return { title: /^\d+$/.test(id) ? `Area ${id}` : "Area" }
}

export default async function LocationPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!/^\d+$/.test(id)) notFound()
  const [location, user] = await Promise.all([
    apiGet<Location>(`/api/locations/${id}`),
    getCurrentUser(),
  ])

  const needsPieces = location.needs.some((n) => n.unit === "pieces")
  const needsMoney = location.needs.some((n) => n.unit === "taka")
  const here = `/locations/${location.location_id}`

  return (
    <PageShell className="max-w-4xl">
      <div className="flex flex-col gap-3">
        <Link
          href="/locations"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          ← Aid needs list
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {location.area}
            </h1>
            <p className="text-muted-foreground">
              {location.district}, {location.division} · listed{" "}
              {formatDate(location.listed_on)}
            </p>
          </div>
          <ReliefBadge type={location.relief_type} className="h-7 px-3 text-sm" />
        </div>
        <p className="max-w-2xl text-pretty">{location.description}</p>
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div>
            <dt className="text-muted-foreground">Relief</dt>
            <dd className="font-medium">{RELIEF_LABEL[location.relief_type]}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">People affected</dt>
            <dd className="font-medium tabular-nums">
              {formatNumber(location.people_affected)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Confirmed volunteers</dt>
            <dd className="flex items-center gap-1.5 font-medium tabular-nums">
              <UsersIcon className="size-4" aria-hidden />
              {formatNumber(location.volunteer_count)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="grid gap-6 md:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>What this area needs</CardTitle>
            <CardDescription>
              Received counts approved pledges and donations that name this
              area and the matching aid type.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {location.needs.map((need) => (
              <NeedProgress key={need.aid_type_id} need={need} />
            ))}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Help this area</CardTitle>
            <CardDescription>
              Everything you send is checked by an admin before it counts.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {user === null ? (
              <Link
                href={`/sign-in?next=${encodeURIComponent(here)}`}
                className={buttonVariants()}
              >
                Sign in to help
              </Link>
            ) : (
              <>
                {needsMoney && (
                  <Link
                    href={`/pledge?location=${location.location_id}`}
                    className={buttonVariants()}
                  >
                    <HandCoinsIcon data-icon="inline-start" aria-hidden />
                    Pledge money
                  </Link>
                )}
                {needsPieces && (
                  <Link
                    href={`/donate?location=${location.location_id}`}
                    className={buttonVariants({ variant: needsMoney ? "outline" : "default" })}
                  >
                    <ShirtIcon data-icon="inline-start" aria-hidden />
                    Donate clothes or blankets
                  </Link>
                )}
                {user.role === "volunteer" && (
                  <Link
                    href={`/me/volunteering?location=${location.location_id}`}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    <CalendarCheckIcon data-icon="inline-start" aria-hidden />
                    Volunteer here
                  </Link>
                )}
                {user.role === "general" && (
                  <p className="text-sm text-muted-foreground">
                    Want to help on the ground?{" "}
                    <Link
                      href="/me?tab=upgrade"
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Ask to become a volunteer
                    </Link>
                    .
                  </p>
                )}
                {user.role === "admin" && (
                  <Link
                    href={`/admin/locations/${location.location_id}`}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    <PencilIcon data-icon="inline-start" aria-hidden />
                    Edit relief type &amp; estimates
                  </Link>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}
