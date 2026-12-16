import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { Logo } from "@/components/logo"
import { UserMenu, type MenuLink } from "@/components/user-menu"
import { getCurrentUser } from "@/lib/server-api"
import type { Role, User } from "@/lib/types"

const ROLE_LABEL: Record<Role, string> = {
  general: "General user",
  volunteer: "Volunteer",
  admin: "Admin",
}

type NavItem = { href: string; label: string }

const PUBLIC_NAV: NavItem[] = [
  { href: "/locations", label: "Needs list" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#top-helpers", label: "Top helpers" },
]

function navFor(user: User): NavItem[] {
  const items: NavItem[] = [
    { href: "/locations", label: "Needs list" },
    { href: "/pledge", label: "Pledge" },
    { href: "/donate", label: "Donate" },
    { href: "/locations/request", label: "Request an area" },
  ]
  if (user.role === "volunteer") {
    items.push({ href: "/me/volunteering", label: "Volunteering" })
  }
  if (user.role === "admin") {
    items.push({ href: "/admin/review", label: "Review" })
    items.push({ href: "/admin/users", label: "Users" })
    items.push({ href: "/admin/report", label: "Report" })
  }
  return items
}

function menuFor(user: User): MenuLink[] {
  const links: MenuLink[] = [{ href: "/me", label: "My account" }]
  if (user.role === "general") {
    links.push({ href: "/me?tab=upgrade", label: "Become a volunteer" })
  }
  if (user.role === "volunteer") {
    links.push({ href: "/me/volunteering", label: "My volunteering" })
  }
  links.push({ href: "/me/certificates", label: "My certificates" })
  return links
}

export async function SiteHeader() {
  const user = await getCurrentUser()
  const nav = user ? navFor(user) : PUBLIC_NAV

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-backdrop-filter:bg-background/70 print:hidden">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <UserMenu
              name={user.name}
              email={user.email}
              roleLabel={ROLE_LABEL[user.role]}
              links={menuFor(user)}
            />
          ) : (
            <>
              <Link
                href="/sign-in"
                className={buttonVariants({ variant: "ghost" })}
              >
                Sign in
              </Link>
              <Link href="/sign-up" className={buttonVariants()}>
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
      {/* Small screens: the same links in a scrollable row. */}
      <nav
        aria-label="Main (compact)"
        className="flex gap-1 overflow-x-auto border-t px-2 py-1.5 lg:hidden"
      >
        {nav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  )
}
