import { CheckIcon } from "lucide-react"

import { Logo } from "@/components/logo"

const FACTS = [
  "One shared list of areas hit by cold waves and floods, and what each still needs",
  "Every pledge and donation is checked before it counts",
  "Volunteers confirm their days and get a printable certificate",
]

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_25rem_at_100%_0%,rgb(255_255_255/0.14),transparent_70%)]"
        />
        <Logo className="relative [&>span]:bg-primary-foreground [&>span]:text-primary" />
        <div className="relative flex max-w-md flex-col gap-6">
          <p className="text-3xl leading-tight font-semibold tracking-tight text-balance">
            See where help is needed most, and send it there first.
          </p>
          <ul className="flex flex-col gap-3 text-primary-foreground/85">
            {FACTS.map((fact) => (
              <li key={fact} className="flex gap-3">
                <CheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                {fact}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-primary-foreground/70">
          Winter and flood aid coordination for Bangladesh.
        </p>
      </aside>

      <main className="flex flex-col p-6 sm:p-10">
        <Logo className="lg:hidden" />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </main>
    </div>
  )
}
