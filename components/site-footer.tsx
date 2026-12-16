import { Logo } from "@/components/logo"

export function SiteFooter() {
  return (
    <footer className="border-t print:hidden">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Logo className="text-foreground" />
        <p>
          Winter and flood aid coordination for Bangladesh. Pledges are
          promises; no payment is taken online.
        </p>
      </div>
    </footer>
  )
}
