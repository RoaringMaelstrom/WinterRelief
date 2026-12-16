import type { Metadata } from "next"
import Link from "next/link"
import { AwardIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { EmptyState, PageHeader, PageShell } from "@/components/page-header"
import { formatDate, formatHours } from "@/lib/format"
import { apiGet, requireUser } from "@/lib/server-api"
import type { Certificate } from "@/lib/types"
import { certificateNumber } from "./certificate-number"

export const metadata: Metadata = { title: "My certificates" }

export default async function CertificatesPage() {
  await requireUser("/me/certificates")
  // Opening this page also issues any certificates that have become due.
  const certificates = await apiGet<Certificate[]>("/api/me/certificates")

  return (
    <PageShell>
      <PageHeader
        title="My certificates"
        description="A certificate is added automatically after each confirmed volunteering day has passed."
      />
      {certificates.length === 0 ? (
        <EmptyState>
          <AwardIcon className="size-6" aria-hidden />
          <p>
            No certificates yet. They appear here the day after a confirmed
            volunteering date.
          </p>
          <Link
            href="/me/volunteering"
            className={buttonVariants({ variant: "outline" })}
          >
            Go to volunteering
          </Link>
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {certificates.map((c) => (
            <li key={c.certificate_id}>
              <Card className="h-full">
                <CardHeader>
                  <CardDescription className="flex items-center gap-1.5">
                    <AwardIcon className="size-3.5 text-primary" aria-hidden />
                    {certificateNumber(c.certificate_id)}
                  </CardDescription>
                  <CardTitle>{c.area}</CardTitle>
                  <CardDescription>
                    {c.district}, {c.division}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1">
                  <p>
                    {formatDate(c.volunteer_date)} ·{" "}
                    {formatHours(c.hours_helped)}
                  </p>
                </CardContent>
                <CardFooter>
                  <Link
                    href={`/me/certificates/${c.certificate_id}`}
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                    })}
                  >
                    View &amp; print
                  </Link>
                </CardFooter>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  )
}
