import { useTranslation } from "react-i18next"
import { Badge } from "@/components/ui/badge"
import type { ClearanceStatus, ExitStatus } from "@/services/exits"

const STATUS_VARIANT: Record<
  ExitStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  DRAFT: "outline",
  PENDING_APPROVAL: "secondary",
  APPROVED: "secondary",
  COMPLETED: "default",
  CANCELLED: "outline",
}

export function ExitStatusBadge({ status }: { status: ExitStatus }) {
  const { t } = useTranslation()
  return (
    <Badge variant={STATUS_VARIANT[status]}>
      {t(`exits.statuses.${status}`)}
    </Badge>
  )
}

export function ClearanceBadge({ status }: { status: ClearanceStatus }) {
  const { t } = useTranslation()
  return (
    <Badge variant={status === "PENDING" ? "outline" : "secondary"}>
      {t(`exits.clearance.statuses.${status}`)}
    </Badge>
  )
}

/** "3 of 6 cleared", or a dash before clearance starts. */
export function ClearanceProgress({
  total,
  open,
}: {
  total: number
  open: number
}) {
  const { t } = useTranslation()
  if (total === 0) return <span className="text-muted-foreground">—</span>
  return (
    <span className="tabular-nums">
      {t("exits.clearance.progress", { done: total - open, total })}
    </span>
  )
}
