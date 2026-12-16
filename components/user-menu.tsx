"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import { ChevronDownIcon, LogOutIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { apiFetch } from "@/lib/api"

export type MenuLink = { href: string; label: string }

function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  const letters =
    parts.length === 1 ? parts[0]!.slice(0, 2) : parts[0]![0]! + parts.at(-1)![0]!
  return letters.toUpperCase()
}

/** Avatar button with a dropdown: who you are, your pages, and sign out. */
export function UserMenu({
  name,
  email,
  roleLabel,
  links,
}: {
  name: string
  email: string
  roleLabel: string
  links: MenuLink[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  function signOut() {
    startTransition(async () => {
      try {
        await apiFetch("/api/auth/logout", { method: "POST" })
      } finally {
        setOpen(false)
        router.push("/")
        router.refresh()
      }
    })
  }

  return (
    <div ref={container} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-full border bg-card py-1 pr-2 pl-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="grid size-7 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
          {initials(name)}
        </span>
        <span className="hidden max-w-32 truncate text-sm font-medium sm:block">
          {name}
        </span>
        <ChevronDownIcon
          className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg"
        >
          <div className="flex flex-col gap-1 border-b p-3">
            <p className="truncate font-medium">{name}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
            <Badge variant="secondary" className="mt-1 w-fit">
              {roleLabel}
            </Badge>
          </div>
          <nav className="flex flex-col p-1.5" aria-label="Account">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="rounded-md px-2.5 py-2 text-sm outline-none hover:bg-muted focus-visible:bg-muted"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="border-t p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={signOut}
              disabled={pending}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted disabled:opacity-60"
            >
              <LogOutIcon className="size-4" aria-hidden />
              {pending ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
