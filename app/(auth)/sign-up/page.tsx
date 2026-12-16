import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { safeNextPath } from "@/lib/api"
import { getCurrentUser } from "@/lib/server-api"
import { SignUpForm } from "./sign-up-form"

export const metadata: Metadata = { title: "Create an account" }

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const next = safeNextPath((await searchParams).next)
  if (await getCurrentUser()) redirect(next)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">
          Create your account
        </h1>
        <p className="text-sm text-muted-foreground">
          Join WinterRelief to pledge, donate, request an area in need or
          become a volunteer.
        </p>
      </div>
      <SignUpForm next={next} />
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href={
            next === "/"
              ? "/sign-in"
              : `/sign-in?next=${encodeURIComponent(next)}`
          }
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  )
}
