import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { safeNextPath } from "@/lib/api"
import { getCurrentUser } from "@/lib/server-api"
import { SignInForm } from "./sign-in-form"

export const metadata: Metadata = { title: "Sign in" }

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const next = safeNextPath((await searchParams).next)
  if (await getCurrentUser()) redirect(next)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
        <p className="text-sm text-muted-foreground">
          Sign in to pledge, donate, volunteer and track your submissions.
        </p>
      </div>
      <SignInForm next={next} />
      <p className="text-center text-sm text-muted-foreground">
        New to WinterRelief?{" "}
        <Link
          href={
            next === "/"
              ? "/sign-up"
              : `/sign-up?next=${encodeURIComponent(next)}`
          }
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  )
}
