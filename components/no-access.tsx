import Link from "next/link"
import { ShieldAlertIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { PageShell } from "@/components/page-header"

/** Shown when a signed-in user opens a page their role can't use. */
export function NoAccess({ message }: { message: string }) {
  return (
    <PageShell className="max-w-xl items-center py-24 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-muted">
        <ShieldAlertIcon className="size-6 text-muted-foreground" aria-hidden />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          This page isn&apos;t available to you
        </h1>
        <p className="text-muted-foreground">{message}</p>
      </div>
      <Link href="/me" className={buttonVariants({ variant: "outline" })}>
        Go to my account
      </Link>
    </PageShell>
  )
}
