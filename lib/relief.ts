import { DropletsIcon, SnowflakeIcon, WavesIcon, type LucideIcon } from "lucide-react"

import type { ReliefType } from "@/lib/types"

export const RELIEF_LABEL: Record<ReliefType, string> = {
  winter: "Winter relief",
  flood: "Flood relief",
  both: "Winter & flood relief",
}

export const RELIEF_SHORT: Record<ReliefType, string> = {
  winter: "Winter",
  flood: "Flood",
  both: "Winter + flood",
}

export const RELIEF_ICON: Record<ReliefType, LucideIcon> = {
  winter: SnowflakeIcon,
  flood: WavesIcon,
  both: DropletsIcon,
}

export const RELIEF_TYPES: ReliefType[] = ["winter", "flood", "both"]

export function isReliefType(value: unknown): value is ReliefType {
  return value === "winter" || value === "flood" || value === "both"
}
