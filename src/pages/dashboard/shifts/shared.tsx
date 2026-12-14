import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { RosterStatus, ShiftTypeRef, SwapStatus } from "@/services/shifts"
import { colourClass } from "./utils"

/** A shift type's abbreviation on its colour. */
export function ShiftChip({
  type,
  className,
}: {
  type: Pick<ShiftTypeRef, "abbreviation" | "colour" | "name">
  className?: string
}) {
  return (
    <span
      title={type.name}
      className={cn(
        "inline-flex min-w-7 items-center justify-center rounded px-1.5 py-0.5 text-xs font-semibold",
        colourClass(type.colour),
        className
      )}
    >
      {type.abbreviation}
    </span>
  )
}

export function RosterStatusBadge({ status }: { status: RosterStatus }) {
  const { t } = useTranslation()
  return (
    <Badge variant={status === "PUBLISHED" ? "default" : "outline"}>
      {t(`shifts.roster_statuses.${status}`)}
    </Badge>
  )
}

const SWAP_VARIANTS: Record<
  SwapStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  PENDING: "outline",
  APPROVED: "default",
  REJECTED: "destructive",
  CANCELLED: "secondary",
}

export function SwapStatusBadge({ status }: { status: SwapStatus }) {
  const { t } = useTranslation()
  return (
    <Badge variant={SWAP_VARIANTS[status]}>
      {t(`shifts.swap_statuses.${status}`)}
    </Badge>
  )
}
