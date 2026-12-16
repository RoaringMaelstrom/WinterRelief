import type { Metadata } from "next"
import Link from "next/link"
import { SearchIcon, SearchXIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { NoAccess } from "@/components/no-access"
import { EmptyState, PageHeader, PageShell } from "@/components/page-header"
import { formatDate } from "@/lib/format"
import { apiGet, hasRole, requireUser } from "@/lib/server-api"
import type { Role, UserList } from "@/lib/types"
import { CreateAdminDialog } from "./create-admin-dialog"
import { UserActions } from "./user-actions"

export const metadata: Metadata = { title: "Users" }

const ROLE_LABEL: Record<Role, string> = {
  general: "General",
  volunteer: "Volunteer",
  admin: "Admin",
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? ""
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const me = await requireUser("/admin/users")
  if (!hasRole(me, "admin")) {
    return <NoAccess message="Only admins manage accounts." />
  }
  const params = await searchParams
  const q = first(params.q).trim()
  const role = ["general", "volunteer", "admin"].includes(first(params.role))
    ? first(params.role)
    : ""
  const status = ["active", "deleted"].includes(first(params.status))
    ? first(params.status)
    : ""

  const query = new URLSearchParams()
  if (q) query.set("q", q)
  if (role) query.set("role", role)
  if (status) query.set("status", status)
  const { users, admin_count } = await apiGet<UserList>(`/api/admin/users?${query}`)
  const filtered = !!(q || role || status)

  return (
    <PageShell>
      <PageHeader
        title="Users"
        description="Create admin accounts, remove an admin or the volunteer role (the person becomes a general user), or delete an account. Deleted accounts can't sign in, but their approved records stay. The last remaining admin can't be removed or deleted."
        actions={<CreateAdminDialog />}
      />

      <form method="get" className="flex flex-wrap items-end gap-3 rounded-xl border p-4">
        <label className="flex min-w-56 flex-1 flex-col gap-1.5 text-sm font-medium">
          Search
          <span className="relative">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input name="q" defaultValue={q} placeholder="Name or email" className="pl-8" />
          </span>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Role
          <NativeSelect name="role" defaultValue={role}>
            <NativeSelectOption value="">All roles</NativeSelectOption>
            <NativeSelectOption value="general">General</NativeSelectOption>
            <NativeSelectOption value="volunteer">Volunteer</NativeSelectOption>
            <NativeSelectOption value="admin">Admin</NativeSelectOption>
          </NativeSelect>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Status
          <NativeSelect name="status" defaultValue={status}>
            <NativeSelectOption value="">Any status</NativeSelectOption>
            <NativeSelectOption value="active">Active</NativeSelectOption>
            <NativeSelectOption value="deleted">Deleted</NativeSelectOption>
          </NativeSelect>
        </label>
        <Button type="submit">Apply</Button>
        {filtered && (
          <Link href="/admin/users" className={buttonVariants({ variant: "outline" })}>
            Reset
          </Link>
        )}
      </form>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {users.length} {users.length === 1 ? "account" : "accounts"}
        {filtered ? " match" : ""} · {admin_count}{" "}
        {admin_count === 1 ? "active admin" : "active admins"} in total.
      </p>

      {users.length === 0 ? (
        <EmptyState>
          <SearchXIcon className="size-6" aria-hidden />
          <p>No accounts match.</p>
        </EmptyState>
      ) : (
        <div className="rounded-xl ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.user_id} className={u.account_status === "deleted" ? "opacity-60" : undefined}>
                  <TableCell className="font-medium whitespace-normal">
                    {u.name}
                    {u.is_self && (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <span className="block">{u.email}</span>
                    <span className="block text-xs text-muted-foreground">{u.phone}</span>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant={u.role === "admin" ? "default" : "secondary"}>
                        {ROLE_LABEL[u.role]}
                      </Badge>
                      {u.account_status === "deleted" && (
                        <Badge variant="destructive">Deleted</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{formatDate(u.created_at)}</TableCell>
                  <TableCell className="text-right">
                    <UserActions user={u} isLastAdmin={u.role === "admin" && admin_count <= 1} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </PageShell>
  )
}
