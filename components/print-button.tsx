"use client"

import { PrinterIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <Button onClick={() => window.print()}>
      <PrinterIcon data-icon="inline-start" aria-hidden />
      {label}
    </Button>
  )
}
