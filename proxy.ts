import { NextResponse, type NextRequest } from "next/server"

/**
 * Optimistic check only: signed-out visitors to account, admin and submission pages go to
 * sign-in first. Real authorisation always happens in Flask, and each page
 * also checks the user's role.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has("session")) return NextResponse.next()

  const { pathname, search } = request.nextUrl
  const signIn = new URL("/sign-in", request.url)
  signIn.searchParams.set("next", pathname + search)
  return NextResponse.redirect(signIn)
}

export const config = {
  matcher: [
    "/me/:path*",
    "/admin/:path*",
    "/locations/request",
    "/pledge",
    "/donate",
  ],
}
