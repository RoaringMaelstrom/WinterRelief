import type { ApiErrorBody } from "@/lib/types"

/** An error from the Flask API (or from failing to reach it). */
export class ApiError extends Error {
  readonly status: number
  readonly fields: Record<string, string>

  constructor(
    message: string,
    status: number,
    fields: Record<string, string> = {}
  ) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.fields = fields
  }
}

const UNREACHABLE =
  "We couldn't reach the WinterRelief server. Please try again in a moment."

/**
 * Call the Flask API from the browser. Requests go to `/api/...` on the Next
 * origin, which rewrites them to Flask (see next.config.ts), so the session
 * cookie is sent and stored automatically.
 */
export async function apiFetch<T>(
  path: string,
  { json, ...init }: RequestInit & { json?: unknown } = {}
): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      credentials: "include",
      ...init,
      headers: {
        Accept: "application/json",
        ...(json === undefined ? {} : { "Content-Type": "application/json" }),
        ...init.headers,
      },
      body: json === undefined ? init.body : JSON.stringify(json),
    })
  } catch {
    throw new ApiError(UNREACHABLE, 0)
  }

  const isJson = response.headers
    .get("content-type")
    ?.includes("application/json")
  const body: unknown = isJson ? await response.json().catch(() => null) : null

  if (!response.ok) {
    const err = body as Partial<ApiErrorBody> | null
    if (err && typeof err.error === "string") {
      throw new ApiError(err.error, response.status, err.fields ?? {})
    }
    // A non-JSON error (e.g. the proxy failing because Flask is down).
    throw new ApiError(
      response.status >= 500 ? UNREACHABLE : "Something went wrong.",
      response.status
    )
  }

  return body as T
}

/**
 * Only allow same-site relative paths as post-login destinations, so
 * `?next=https://evil.example` or `?next=//evil.example` can't redirect away.
 */
export function safeNextPath(next: string | string[] | undefined): string {
  const value = Array.isArray(next) ? next[0] : next
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/"
  if (value.startsWith("/\\")) return "/"
  return value
}
