import { useTranslation } from "react-i18next"
import { AlertTriangleIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { todayIso } from "@/lib/format"
import {
  BASIC_CODE,
  type LineSection,
  type PayComponent,
  type PayLine,
  type PayPreview,
  type PayRate,
  type PayWarning,
} from "@/services/payroll"
import type { PayRunStatus } from "@/services/payruns"
import { amount, percent, useWarningText } from "./utils"

export function KindBadge({ kind }: { kind: PayComponent["kind"] }) {
  const { t } = useTranslation()
  const variant =
    kind === "DEDUCTION"
      ? "destructive"
      : kind === "EMPLOYER_CONTRIBUTION"
        ? "secondary"
        : "outline"
  return (
    <Badge variant={variant} className="whitespace-nowrap">
      {t(`payroll.kinds.${kind}`)}
    </Badge>
  )
}

export function RateStatusBadge({ rate }: { rate: PayRate }) {
  const { t } = useTranslation()
  if (rate.status === "DRAFT")
    return <Badge variant="outline">{t("payroll.rates.statuses.DRAFT")}</Badge>
  const today = todayIso()
  const state =
    rate.effectiveFrom > today
      ? "UPCOMING"
      : rate.effectiveTo && rate.effectiveTo < today
        ? "ENDED"
        : "IN_FORCE"
  return (
    <Badge variant={state === "IN_FORCE" ? "default" : "secondary"}>
      {t(`payroll.rates.statuses.${state}`)}
    </Badge>
  )
}

export function PayWarnings({
  warnings,
  title,
}: {
  warnings: PayWarning[]
  title?: string
}) {
  const { t } = useTranslation()
  const text = useWarningText()
  if (warnings.length === 0) return null
  return (
    <Alert>
      <AlertTriangleIcon />
      <AlertTitle>{title ?? t("payroll.warnings.title")}</AlertTitle>
      <AlertDescription>
        <ul className="list-disc space-y-1 pl-4">
          {warnings.map((w, i) => (
            <li key={`${w.code}-${i}`}>{text(w)}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}

const SECTIONS: { section: LineSection[]; key: string }[] = [
  { section: ["EARNING", "BENEFIT"], key: "earnings" },
  { section: ["DEDUCTION"], key: "deductions" },
  { section: ["EMPLOYER"], key: "employer" },
]

function lineName(line: PayLine, t: (key: string) => string) {
  if (line.code === BASIC_CODE) return t("payroll.payslip.basic")
  return line.name
}

/** How a computed line was reached: "10% of 1,200,000.00 (v2)". */
function useLineBasis() {
  const { t } = useTranslation()
  return (line: PayLine): string | null => {
    if (line.base == null) {
      return line.section === "BENEFIT" ? t("payroll.payslip.in_kind") : null
    }
    const base = `${t(`payroll.bases.${line.baseKind}`)} ${amount(line.base)}`
    const how =
      line.method === "PERCENTAGE"
        ? t("payroll.payslip.basis_percent", { rate: percent(line.rate), base })
        : line.method === "BANDS"
          ? t("payroll.payslip.basis_bands", { base })
          : t("payroll.payslip.basis_fixed")
    const limited = line.limited ? ` · ${t("payroll.payslip.limited")}` : ""
    return `${how} · v${line.version}${limited}`
  }
}

/** A payslip: earnings, deductions, net pay and the employer's share. */
/** The figures a payslip shows, from a preview or a stored pay run. */
export type PayslipFigures = Pick<
  PayPreview,
  | "currency"
  | "daysPaid"
  | "daysInPeriod"
  | "lines"
  | "bases"
  | "gross"
  | "totalDeductions"
  | "net"
  | "employerContributions"
  | "employerCost"
  | "warnings"
>

export function Payslip({ slip }: { slip: PayslipFigures }) {
  const { t } = useTranslation()
  const basis = useLineBasis()
  const totals: Record<string, string> = {
    earnings: slip.gross,
    deductions: slip.totalDeductions,
    employer: slip.employerContributions,
  }
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("payroll.payslip.item")}</TableHead>
              <TableHead>{t("payroll.payslip.basis")}</TableHead>
              <TableHead className="text-right">
                {t("payroll.payslip.amount", { currency: slip.currency })}
              </TableHead>
            </TableRow>
          </TableHeader>
          {SECTIONS.map(({ section, key }) => {
            const lines = slip.lines.filter((l) => section.includes(l.section))
            return (
              <TableBody key={key}>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableCell colSpan={3} className="font-medium">
                    {t(`payroll.payslip.${key}`)}
                  </TableCell>
                </TableRow>
                {lines.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="text-sm text-muted-foreground"
                    >
                      {t("payroll.payslip.none")}
                    </TableCell>
                  </TableRow>
                ) : (
                  lines.map((line, i) => (
                    <TableRow key={`${key}-${line.code}-${i}`}>
                      <TableCell>{lineName(line, t)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {basis(line) ?? "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {amount(line.amount)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={2} className="text-right font-medium">
                    {t(`payroll.payslip.total_${key}`)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {amount(totals[key])}
                  </TableCell>
                </TableRow>
              </TableBody>
            )
          })}
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2} className="text-right font-semibold">
                {t("payroll.payslip.net")}
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">
                {amount(slip.net)}
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell colSpan={2} className="text-right">
                {t("payroll.payslip.employer_cost")}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {amount(slip.employerCost)}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {(
                [
                  "basic",
                  "gross",
                  "taxable",
                  "pensionable",
                  "wcf",
                  "sdl",
                ] as const
              ).map((k) => (
                <TableHead key={k} className="text-right whitespace-nowrap">
                  {t(`payroll.payslip.bases.${k}`)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow className="hover:bg-transparent">
              {(
                [
                  "basic",
                  "gross",
                  "taxable",
                  "pensionable",
                  "wcf",
                  "sdl",
                ] as const
              ).map((k) => (
                <TableCell key={k} className="text-right tabular-nums">
                  {amount(slip.bases[k])}
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </div>
      {slip.daysPaid < slip.daysInPeriod && (
        <p className="text-sm text-muted-foreground">
          {t("payroll.payslip.prorated", {
            days: slip.daysPaid,
            of: slip.daysInPeriod,
          })}
        </p>
      )}
      <PayWarnings warnings={slip.warnings} />
    </div>
  )
}

const RUN_VARIANT: Record<
  PayRunStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  CALCULATED: "outline",
  UNDER_REVIEW: "secondary",
  APPROVED: "secondary",
  POSTED: "default",
  PAID: "default",
  REVERSED: "destructive",
  CANCELLED: "outline",
}

export function PayRunStatusBadge({ status }: { status: PayRunStatus }) {
  const { t } = useTranslation()
  return (
    <Badge variant={RUN_VARIANT[status]}>
      {t(`payroll.runs.statuses.${status}`)}
    </Badge>
  )
}
