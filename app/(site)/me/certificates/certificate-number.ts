/** "WR-000123": a stable, printable reference for a certificate. */
export function certificateNumber(certificateId: number): string {
  return `WR-${String(certificateId).padStart(6, "0")}`
}
