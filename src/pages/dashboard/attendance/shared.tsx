import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type {
  CorrectionStatus,
  DayStatus,
  OvertimeStatus,
} from "@/services/attendance"

type Variant = "default" | "secondary" | "outline" | "destructive"

const DAY_TONES: Record<DayStatus, string> = {
  PRESENT: "text-foreground",
  INCOMPLETE: "text-amber-700 dark:text-amber-400",
  ABSENT: "text-destructive",
  LEAVE: "text-sky-700 dark:text-sky-400",
  HOLIDAY: "text-violet-700 dark:text-violet-400",
  REST: "text-muted-foreground",
  UPCOMING: "text-muted-foreground",
}

export function DayStatusText({ status }: { status: DayStatus }) {
  const { t } = useTranslation()
  return (
    <span className={cn("text-sm font-medium", DAY_TONES[status])}>
      {t(`attendance.day_statuses.${status}`)}
    </span>
  )
}

const CORRECTION_VARIANTS: Record<CorrectionStatus, Variant> = {
  PENDING: "outline",
  APPROVED: "default",
  REJECTED: "destructive",
  CANCELLED: "secondary",
}

export function CorrectionStatusBadge({
  status,
}: {
  status: CorrectionStatus
}) {
  const { t } = useTranslation()
  return (
    <Badge variant={CORRECTION_VARIANTS[status]}>
      {t(`attendance.correction_statuses.${status}`)}
    </Badge>
  )
}

const OVERTIME_VARIANTS: Record<OvertimeStatus, Variant> = {
  PENDING: "outline",
  APPROVED: "default",
  PAID: "secondary",
  REJECTED: "destructive",
  CANCELLED: "secondary",
}

export function OvertimeStatusBadge({ status }: { status: OvertimeStatus }) {
  const { t } = useTranslation()
  return (
    <Badge variant={OVERTIME_VARIANTS[status]}>
      {t(`attendance.overtime_statuses.${status}`)}
    </Badge>
  )
}
