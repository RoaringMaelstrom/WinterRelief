import { cookies } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { cache } from "react"

import type { Leaderboards, Role, User } from "@/lib/types"

// Server Components call Flask directly (not through the rewrite) and forward
// the visitor's cookies so Flask sees the same session.
const API_URL = process.env.API_URL ?? "http://127.0.0.1:5000"

/** Name of Flask's session cookie (Flask's default). */
const SESSION_COOKIE = "session"

async function serverFetch(path: string, forwardCookies: boolean) {
  const headers: HeadersInit = { Accept: "application/json" }
  if (forwardCookies) {
    headers.cookie = (await cookies()).toString()
  }
  return fetch(`${API_URL}${path}`, { headers, cache: "no-store" })
}

/**
 * The signed-in user, or null if signed out or the API is unreachable.
 * Wrapped in `cache` so the header and the page share one lookup per request.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  if (!(await cookies()).has(SESSION_COOKIE)) return null
  try {
    const response = await serverFetch("/api/auth/me", true)
    if (!response.ok) return null
    return (await response.json()) as User
  } catch {
    return null
  }
})

/**
 * For protected pages: the signed-in user, or a redirect to sign-in that
 * comes back to `returnTo` afterwards.
 */
export async function requireUser(returnTo: string): Promise<User> {
  const user = await getCurrentUser()
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`)
  return user
}

export function hasRole(user: User, ...roles: Role[]): boolean {
  return roles.includes(user.role)
}

/**
 * GET a JSON resource from Flask as the signed-in user. 404 renders the
 * not-found page; any other failure throws to the nearest error boundary.
 */
export async function apiGet<T>(path: string): Promise<T> {
  let response: Response
  try {
    response = await serverFetch(path, true)
  } catch {
    throw new Error("We couldn't reach the WinterRelief server.")
  }
  if (response.status === 404) notFound()
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: string
    } | null
    throw new Error(body?.error ?? `Request failed (${response.status}).`)
  }
  return (await response.json()) as T
}

/** Landing page figures (F3), or null if the API is unreachable. */
export async function getLeaderboards(): Promise<Leaderboards | null> {
  try {
    const response = await serverFetch("/api/stats/leaderboards", false)
    if (!response.ok) return null
    return (await response.json()) as Leaderboards
  } catch {
    return null
  }
}
