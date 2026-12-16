import Link from "next/link"
import {
  ArrowRightIcon,
  CalendarCheckIcon,
  HandCoinsIcon,
  HandHeartIcon,
  MapPinPlusIcon,
  SearchIcon,
  ShieldCheckIcon,
  ShirtIcon,
  SnowflakeIcon,
  TrophyIcon,
  WavesIcon,
  type LucideIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { formatDate, formatNumber, formatTaka } from "@/lib/format"
import { getCurrentUser, getLeaderboards } from "@/lib/server-api"
import type { LandingTotals, Leaderboards } from "@/lib/types"

export default async function LandingPage() {
  const [user, boards] = await Promise.all([
    getCurrentUser(),
    getLeaderboards(),
  ])

  return (
    <>
      <Hero signedIn={user !== null} totals={boards?.totals ?? null} />
      <HowItWorks />
      <ReliefTypes />
      <WaysToHelp signedIn={user !== null} />
      <TopHelpers boards={boards} />
      {user === null && <JoinBand />}
    </>
  )
}

/* ------------------------------------------------------------------ Hero */

function Hero({
  signedIn,
  totals,
}: {
  signedIn: boolean
  totals: LandingTotals | null
}) {
  return (
    <section className="relative overflow-hidden border-b">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_10%_-10%,var(--color-accent),transparent_70%)]"
      />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.25fr_1fr] lg:items-center">
        <div className="flex flex-col items-start gap-6">
          <Badge variant="outline" className="h-6 px-2.5">
            Winter relief · Flood relief · Bangladesh
          </Badge>
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            See where help is needed most, and send it there first.
          </h1>
          <p className="max-w-xl text-lg text-pretty text-muted-foreground">
            Cold waves hit the north every winter and floods cut off villages
            every monsoon. WinterRelief keeps one shared list of the areas in
            need and what each is still missing: clothes, blankets, food,
            shelter and medicine.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/locations" className={buttonVariants({ size: "lg" })}>
              See the needs list
              <ArrowRightIcon data-icon="inline-end" aria-hidden />
            </Link>
            {signedIn ? (
              <Link
                href="#ways-to-help"
                className={buttonVariants({ size: "lg", variant: "outline" })}
              >
                Choose how to help
              </Link>
            ) : (
              <Link
                href="/sign-up"
                className={buttonVariants({ size: "lg", variant: "outline" })}
              >
                Sign up to help
              </Link>
            )}
          </div>
        </div>

        <ReliefSoFar totals={totals} />
      </div>
    </section>
  )
}

function ReliefSoFar({ totals }: { totals: LandingTotals | null }) {
  const stats = [
    {
      label: "General fund",
      value: totals ? formatTaka(totals.general_fund) : "—",
    },
    {
      label: "Areas listed",
      value: totals ? formatNumber(totals.locations) : "—",
    },
    {
      label: "Confirmed volunteers",
      value: totals ? formatNumber(totals.volunteers) : "—",
    },
    {
      label: "Needs fully met",
      value: totals
        ? `${formatNumber(totals.needs_met)} of ${formatNumber(totals.needs_total)}`
        : "—",
    },
  ]

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle>Relief so far</CardTitle>
        <CardDescription>
          Only contributions an admin has checked, and volunteers who
          confirmed, are counted.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-border">
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col gap-1 bg-card p-4">
              <dt className="text-xs text-muted-foreground">{stat.label}</dt>
              <dd className="text-xl font-semibold tabular-nums">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}

/* ---------------------------------------------------------- How it works */

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: SearchIcon,
    title: "Find an area in need",
    body: "Every listed area is tagged winter relief, flood relief or both, and shows each kind of aid it needs, how much has arrived and what is still missing.",
  },
  {
    icon: HandHeartIcon,
    title: "Pledge, donate or volunteer",
    body: "Promise money, offer clothes or blankets, or sign up to help on the ground on a date that suits you.",
  },
  {
    icon: ShieldCheckIcon,
    title: "Checked before it counts",
    body: "An admin reviews every submission. Totals update the moment it is approved, and only volunteers who confirm are counted.",
  },
]

function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-16 border-b">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SectionHeading
          title="How it works"
          description="Relief is often organised through scattered posts, so some areas get too much and others nothing. WinterRelief keeps one record of what was promised, given and still needed."
        />
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <Card className="h-full">
                <CardHeader>
                  <div className="mb-2 flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground">
                      <step.icon className="size-4.5" aria-hidden />
                    </span>
                    <span className="text-sm font-medium text-muted-foreground">
                      Step {index + 1}
                    </span>
                  </div>
                  <CardTitle className="text-base">{step.title}</CardTitle>
                  <CardDescription>{step.body}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* --------------------------------------------------------- Relief types */

function ReliefTypes() {
  const kinds = [
    {
      icon: SnowflakeIcon,
      title: "Winter relief",
      body: "Warm clothes, blankets and food for people in the cold-wave districts of the north.",
      href: "/locations?relief=winter",
    },
    {
      icon: WavesIcon,
      title: "Flood relief",
      body: "Food, shelter and medicine for villages cut off or washed away by monsoon floods.",
      href: "/locations?relief=flood",
    },
  ]
  return (
    <section className="border-b bg-muted/40">
      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-12 sm:px-6 md:grid-cols-2">
        {kinds.map((kind) => (
          <Link key={kind.title} href={kind.href} className="group">
            <Card className="h-full transition-shadow group-hover:shadow-md">
              <CardHeader>
                <span className="mb-2 grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <kind.icon className="size-4.5" aria-hidden />
                </span>
                <CardTitle className="flex items-center gap-2 text-base">
                  {kind.title}
                  <ArrowRightIcon
                    className="size-4 opacity-0 transition-opacity group-hover:opacity-100"
                    aria-hidden
                  />
                </CardTitle>
                <CardDescription>{kind.body}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  )
}

/* ---------------------------------------------------------- Ways to help */

const WAYS: {
  icon: LucideIcon
  title: string
  body: string
  points: string[]
}[] = [
  {
    icon: HandCoinsIcon,
    title: "Pledge money",
    body: "Promise an amount in taka to the general fund, or for food, shelter or medicine in a chosen area.",
    points: ["A pledge is a promise; no payment is taken online"],
  },
  {
    icon: ShirtIcon,
    title: "Donate clothes & blankets",
    body: "Offer warm clothes or blankets, counted in pieces, and point them at the area that needs them.",
    points: ["Add a short note about what you are giving"],
  },
  {
    icon: CalendarCheckIcon,
    title: "Volunteer on the ground",
    body: "Ask an admin to make you a volunteer, then pick a listed area, a date and the hours you can give. Confirm once approved.",
    points: ["A printable certificate after the day"],
  },
  {
    icon: MapPinPlusIcon,
    title: "Request an area in need",
    body: "Know a place hit by cold or floods that has been missed? Tell us where, which relief it needs and how much.",
    points: ["Added to the list once an admin approves it"],
  },
]

function WaysToHelp({ signedIn }: { signedIn: boolean }) {
  return (
    <section id="ways-to-help" className="scroll-mt-16 border-b bg-muted/40">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SectionHeading
          title="Ways to help"
          description="Money and goods are tracked separately for each area and each kind of aid, so you can see exactly where your help goes."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WAYS.map((way) => (
            <Card key={way.title} className="h-full">
              <CardHeader>
                <span className="mb-2 grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <way.icon className="size-4.5" aria-hidden />
                </span>
                <CardTitle className="text-base">{way.title}</CardTitle>
                <CardDescription>{way.body}</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <ul className="text-xs text-muted-foreground">
                  {way.points.map((point) => (
                    <li key={point} className="flex gap-2">
                      <span aria-hidden>•</span>
                      {point}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
        {!signedIn && (
          <p className="mt-8 text-sm text-muted-foreground">
            You need a free account to pledge, donate, request an area or
            volunteer.{" "}
            <Link
              href="/sign-up"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Create one in a minute
            </Link>
            .
          </p>
        )}
      </div>
    </section>
  )
}

/* ----------------------------------------------------------- Top helpers */

function TopHelpers({ boards }: { boards: Leaderboards | null }) {
  return (
    <section id="top-helpers" className="scroll-mt-16 border-b">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SectionHeading
          title="People helping most"
          description="Only approved pledges and confirmed, completed volunteering are counted."
        />
        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          <Leaderboard
            title="Top pledgers"
            description="Highest total of approved pledges"
            empty="No approved pledges yet. Be the first to pledge!"
            rows={(boards?.top_pledgers ?? []).map((row) => ({
              id: row.user_id,
              name: row.name,
              value: formatTaka(row.total_pledged),
            }))}
          />
          <Leaderboard
            title="Recently volunteered"
            description="Latest completed volunteering"
            empty="No completed volunteering yet."
            rows={(boards?.recent_volunteers ?? []).map((row) => ({
              id: row.user_id,
              name: row.name,
              value: formatDate(row.last_volunteered),
            }))}
          />
          <Leaderboard
            title="Most reliefs"
            description="Most confirmed volunteering days that have passed"
            empty="No completed volunteering yet."
            rows={(boards?.most_reliefs ?? []).map((row) => ({
              id: row.user_id,
              name: row.name,
              value: `${formatNumber(row.reliefs)} ${row.reliefs === 1 ? "relief" : "reliefs"} · ${formatNumber(row.total_hours)} h`,
            }))}
          />
        </div>
      </div>
    </section>
  )
}

function Leaderboard({
  title,
  description,
  empty,
  rows,
}: {
  title: string
  description: string
  empty: string
  rows: { id: number; name: string; value: string }[]
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <TrophyIcon className="size-4 text-primary" aria-hidden />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        {rows.length === 0 ? (
          <p className="grid h-full min-h-32 place-items-center rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
            {empty}
          </p>
        ) : (
          <ol className="divide-y">
            {rows.map((row, index) => (
              <li
                key={row.id}
                className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums",
                    index === 0
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">
                  {row.name}
                </span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {row.value}
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}

/* ------------------------------------------------------------- Join band */

function JoinBand() {
  return (
    <section>
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            The cold and the water won&apos;t wait. Neither should help.
          </h2>
          <p className="text-muted-foreground">
            Create an account to pledge, donate, request an area in need or
            become a volunteer.
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/sign-up" className={buttonVariants({ size: "lg" })}>
            Create an account
          </Link>
          <Link
            href="/sign-in"
            className={buttonVariants({ size: "lg", variant: "outline" })}
          >
            Sign in
          </Link>
        </div>
      </div>
    </section>
  )
}

/* --------------------------------------------------------------- Shared */

function SectionHeading({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className="flex max-w-2xl flex-col gap-2">
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        {title}
      </h2>
      <p className="text-pretty text-muted-foreground">{description}</p>
    </div>
  )
}
