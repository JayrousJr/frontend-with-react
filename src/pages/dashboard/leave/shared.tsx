import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { formatCalendarDate } from "@/lib/format"
import type { LeaveRequest, LeaveStatus } from "@/services/leave"

const STATUS_CLASS: Record<LeaveStatus, string> = {
  PENDING:
    "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300",
  APPROVED:
    "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  REJECTED:
    "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-300",
  CANCELLED: "text-muted-foreground",
}

export function LeaveStatusBadge({ status }: { status: LeaveStatus }) {
  const { t } = useTranslation()
  return (
    <Badge variant="outline" className={STATUS_CLASS[status]}>
      {t(`leave.statuses.${status}`)}
    </Badge>
  )
}

/** "3 Mar 2026 – 7 Mar 2026", with half days marked. */
export function LeaveDates({
  request,
}: {
  request: Pick<LeaveRequest, "startDate" | "endDate" | "startHalf" | "endHalf">
}) {
  const { t } = useTranslation()
  const half = ` (${t("leave.fields.half")})`
  const same = request.startDate === request.endDate
  return (
    <span className="tabular-nums">
      {formatCalendarDate(request.startDate)}
      {request.startHalf && half}
      {!same && (
        <>
          {" – "}
          {formatCalendarDate(request.endDate)}
          {request.endHalf && half}
        </>
      )}
    </span>
  )
}

/** Marks figures taken from the law that HR has not confirmed yet. */
export function UnconfirmedBadge() {
  const { t } = useTranslation()
  return (
    <Badge
      variant="outline"
      className="border-amber-300 text-amber-700 dark:border-amber-800 dark:text-amber-400"
      title={t("leave.types.unconfirmed_hint")}
    >
      {t("leave.types.unconfirmed")}
    </Badge>
  )
}
