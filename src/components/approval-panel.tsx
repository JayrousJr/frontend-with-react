import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { InfoIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDateTime } from "@/lib/format"
import {
  currentStep,
  type Approval,
  type ApprovalStep,
  type StepStatus,
} from "@/services/approvals"

const STEP_CLASS: Record<StepStatus, string> = {
  WAITING: "text-muted-foreground",
  PENDING:
    "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300",
  APPROVED:
    "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  REJECTED:
    "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-300",
  CANCELLED: "text-muted-foreground",
}

export function StepStatusBadge({ status }: { status: StepStatus }) {
  const { t } = useTranslation()
  return (
    <Badge variant="outline" className={STEP_CLASS[status]}>
      {t(`approvals.step_statuses.${status}`)}
    </Badge>
  )
}

/** "Baraka Mushi, Chausiku Mushi and 3 others", or why there's nobody. */
function approverNames(step: ApprovalStep, t: TFunction) {
  if (step.approverCount === 0) return t("approvals.nobody")
  const more = step.approverCount - step.approvers.length
  const names = step.approvers.join(", ")
  return more > 0 ? t("approvals.names_more", { names, count: more }) : names
}

/**
 * Who a record is waiting for, in one line: the step and its approvers.
 * For list columns; shows a dash when nothing is pending.
 */
export function WaitingFor({ approval }: { approval: Approval | undefined }) {
  const { t } = useTranslation()
  const step = currentStep(approval)
  if (!approval || !step)
    return <span className="text-muted-foreground">—</span>
  return (
    <span className="whitespace-normal">
      <span className="font-medium">{step.name}</span>
      <span className="text-muted-foreground">
        {" · "}
        {approverNames(step, t)}
      </span>
      {approval.steps.length > 1 && (
        <span className="text-muted-foreground">
          {" "}
          (
          {t("approvals.step_of", {
            step: step.position,
            total: approval.steps.length,
          })}
          )
        </span>
      )}
    </span>
  )
}

/**
 * The record's approval flow: each step, who decides it, and what was
 * decided. Says plainly who the record is waiting for now.
 */
export function ApprovalPanel({
  approval,
}: {
  approval: Approval | null | undefined
}) {
  const { t } = useTranslation()
  if (!approval) return null
  const step = currentStep(approval)
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>{t("approvals.panel.title")}</CardTitle>
        <CardDescription>
          {step
            ? approval.canDecide
              ? t("approvals.panel.yours", { step: step.name })
              : t("approvals.panel.waiting", {
                  step: step.name,
                  names: approverNames(step, t),
                })
            : t(`approvals.panel.${approval.status}`)}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {step?.fallback && (
          <p className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-300">
            <InfoIcon className="mt-0.5 size-4 shrink-0" />
            {t("approvals.panel.fallback", { kind: step.approverLabel })}
          </p>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>{t("approvals.panel.step")}</TableHead>
              <TableHead>{t("approvals.panel.decides")}</TableHead>
              <TableHead>{t("approvals.panel.status")}</TableHead>
              <TableHead>{t("approvals.panel.decision")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {approval.steps.map((s) => (
              <TableRow key={s.position}>
                <TableCell className="tabular-nums">{s.position}</TableCell>
                <TableCell className="font-medium">{s.name}</TableCell>
                <TableCell className="whitespace-normal">
                  {s.decidedBy ??
                    (s.status === "PENDING" || s.status === "WAITING"
                      ? approverNames(s, t)
                      : s.approverLabel)}
                </TableCell>
                <TableCell>
                  <StepStatusBadge status={s.status} />
                </TableCell>
                <TableCell className="whitespace-normal">
                  {s.decidedAt ? (
                    <>
                      <span className="tabular-nums">
                        {formatDateTime(s.decidedAt)}
                      </span>
                      {s.note && (
                        <span className="block text-muted-foreground">
                          {s.note}
                        </span>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
