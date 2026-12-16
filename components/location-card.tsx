import Link from "next/link"
import { ArrowRightIcon, UsersIcon } from "lucide-react"

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { NeedProgress } from "@/components/need-progress"
import { ReliefBadge } from "@/components/relief-badge"
import { formatNumber } from "@/lib/format"
import type { Location } from "@/lib/types"

/** One listed location with its needs, as shown on the needs list. */
export function LocationCard({
  location,
  filteredAid,
}: {
  location: Location
  /** Name of the aid type the list is filtered to, if any. */
  filteredAid?: string
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-base">
              <Link
                href={`/locations/${location.location_id}`}
                className="underline-offset-4 hover:underline"
              >
                {location.area}
              </Link>
            </CardTitle>
            <CardDescription>
              {location.district}, {location.division}
            </CardDescription>
          </div>
          <ReliefBadge type={location.relief_type} />
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span>{formatNumber(location.people_affected)} people affected</span>
          <span className="inline-flex items-center gap-1.5">
            <UsersIcon className="size-3.5" aria-hidden />
            {formatNumber(location.volunteer_count)} confirmed{" "}
            {location.volunteer_count === 1 ? "volunteer" : "volunteers"}
          </span>
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {filteredAid && (
          <p className="text-xs text-muted-foreground">
            Showing {filteredAid.toLowerCase()} only.
          </p>
        )}
        {location.needs.map((need) => (
          <NeedProgress key={need.aid_type_id} need={need} />
        ))}
      </CardContent>
      <CardFooter className="mt-auto">
        <Link
          href={`/locations/${location.location_id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Details, pledge or donate
          <ArrowRightIcon className="size-4" aria-hidden />
        </Link>
      </CardFooter>
    </Card>
  )
}
