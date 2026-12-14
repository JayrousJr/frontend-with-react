import { useTranslation } from "react-i18next"
import { Badge } from "@/components/ui/badge"
import { formatCalendarDate, formatCurrency } from "@/lib/format"
import type { ContractStatus, PayFrequency } from "@/services/contracts"
import { gradeLabel, type SalaryGradeRef } from "@/services/salary-scales"

const STATUS_VARIANT: Record<
  ContractStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  DRAFT: "outline",
  IN_REVIEW: "secondary",
  PENDING_APPROVAL: "secondary",
  APPROVED: "secondary",
  ISSUED: "secondary",
  SIGNED: "secondary",
  ACTIVE: "default",
  SUPERSEDED: "outline",
  EXPIRED: "destructive",
  TERMINATED: "outline",
  CANCELLED: "outline",
}

export function ContractStatusBadge({ status }: { status: ContractStatus }) {
  const { t } = useTranslation()
  return (
    <Badge variant={STATUS_VARIANT[status]}>
      {t(`contracts.statuses.${status}`)}
    </Badge>
  )
}

/** "CON00042 · v2", with the version only once there is more than one. */
export function ContractNumber({
  number,
  version,
}: {
  number: string
  version: number
}) {
  return (
    <span className="font-mono text-xs tabular-nums">
      {number}
      {version > 1 && (
        <span className="text-muted-foreground"> · v{version}</span>
      )}
    </span>
  )
}

/** The end date, and how near it is for a contract in force. */
export function EndDate({
  endDate,
  daysToExpiry,
}: {
  endDate: string | null
  daysToExpiry: number | null
}) {
  const { t } = useTranslation()
  if (!endDate) {
    return (
      <span className="text-muted-foreground">{t("contracts.open_ended")}</span>
    )
  }
  return (
    <div className="tabular-nums">
      {formatCalendarDate(endDate)}
      {daysToExpiry !== null && daysToExpiry <= 90 && (
        <div
          className={
            daysToExpiry < 0
              ? "text-xs text-destructive"
              : "text-xs text-amber-600 dark:text-amber-500"
          }
        >
          {daysToExpiry < 0
            ? t("contracts.expired_ago", { count: -daysToExpiry })
            : t("contracts.days_left", { count: daysToExpiry })}
        </div>
      )}
    </div>
  )
}

/** "TSh 1,250,000 a month". */
export function Pay({
  amount,
  currency,
  frequency,
}: {
  amount: string
  currency: string
  frequency: PayFrequency
}) {
  const { t } = useTranslation()
  return (
    <span className="tabular-nums">
      {formatCurrency(amount, currency)}
      <span className="text-muted-foreground">
        {" "}
        {t(`contracts.per.${frequency}`)}
      </span>
    </span>
  )
}

/** "TGS D (TGS), step 2", or "Ungraded". */
export function PayGrade({
  grade,
  step,
}: {
  grade: SalaryGradeRef | null
  step: number | null
}) {
  const { t } = useTranslation()
  if (!grade) return <>{t("contracts.form.basis.UNGRADED")}</>
  return (
    <>
      {gradeLabel(grade)}
      {step !== null && `, ${t("contracts.step_n", { step })}`}
    </>
  )
}
