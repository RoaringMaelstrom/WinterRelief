import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeftIcon, SnowflakeIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { formatDate, formatHours, formatLongDate } from "@/lib/format"
import { apiGet, requireUser } from "@/lib/server-api"
import type { Certificate } from "@/lib/types"
import { certificateNumber } from "../certificate-number"
import { PrintButton } from "@/components/print-button"

export const metadata: Metadata = { title: "Certificate" }

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!/^\d+$/.test(id)) notFound()
  await requireUser(`/me/certificates/${id}`)
  const c = await apiGet<Certificate>(`/api/me/certificates/${id}`)

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10 sm:px-6 print:max-w-none print:p-0">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Link
          href="/me/certificates"
          className={buttonVariants({ variant: "ghost" })}
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden />
          All certificates
        </Link>
        <PrintButton label="Print certificate" />
      </div>

      <article
        aria-label="Certificate of volunteer service"
        className="rounded-2xl border-8 border-double border-primary/40 bg-card p-2 shadow-sm print:border-primary print:shadow-none"
      >
        <div className="flex flex-col items-center gap-6 rounded-xl border border-primary/20 px-6 py-12 text-center sm:px-16 sm:py-16">
          <div className="flex items-center gap-2 font-semibold tracking-tight text-primary">
            <SnowflakeIcon className="size-5" aria-hidden />
            WinterRelief
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium tracking-[0.25em] text-muted-foreground uppercase">
              Certificate of
            </p>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Volunteer Service
            </h1>
          </div>

          <p className="text-muted-foreground">This certifies that</p>
          <p className="border-b-2 border-primary/30 px-6 pb-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {c.volunteer_name}
          </p>

          <p className="max-w-xl text-lg text-pretty">
            volunteered{" "}
            <span className="font-semibold">{formatHours(c.hours_helped)}</span>{" "}
            in relief work for the people affected at{" "}
            <span className="font-semibold">
              {c.area}, {c.district}, {c.division}
            </span>{" "}
            on{" "}
            <span className="font-semibold">
              {formatLongDate(c.volunteer_date)}
            </span>
            .
          </p>

          <p className="max-w-md text-sm text-muted-foreground">
            Thank you for standing with the people who needed help most.
          </p>

          <dl className="mt-4 grid w-full max-w-lg grid-cols-2 gap-4 border-t pt-6 text-sm">
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground">Certificate no.</dt>
              <dd className="font-mono font-medium">
                {certificateNumber(c.certificate_id)}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground">Issued on</dt>
              <dd className="font-medium">{formatDate(c.issued_on)}</dd>
            </div>
          </dl>
        </div>
      </article>
    </div>
  )
}
