import { Link, useLoaderData } from "react-router"
import { useTranslation } from "react-i18next"
import { ArrowLeftIcon } from "lucide-react"

import { DocumentHeader } from "@/components/document-header"
import { PdfButtons } from "@/components/pdf-buttons"
import { Button } from "@/components/ui/button"
import { useSettings } from "@/context/settings-context"
import { formatCalendarDate } from "@/lib/format"
import { payslipPdfPath } from "@/services/documents"
import type { PayslipDetail } from "@/services/payruns"
import { PayRunStatusBadge, Payslip } from "./shared"
import { amount, payRunPath, usePeriodLabel } from "./utils"

/**
 * One stored payslip, with the figures as the run calculated them, whatever
 * has changed on the employee since. Printing and downloading use the PDF
 * the server makes, so every copy looks the same.
 */
const PayslipPage = () => {
  const { t } = useTranslation()
  const slip = useLoaderData() as PayslipDetail
  const { settings } = useSettings()
  const periodLabel = usePeriodLabel()
  const final = ["POSTED", "PAID"].includes(slip.runStatus)

  const facts: [string, string | null][] = [
    [t("payroll.runs.fields.employee_number"), slip.employeeNumber],
    [t("payroll.payslip_page.position"), slip.positionTitle],
    [t("payroll.payslip_page.contract"), slip.contractNumber],
    [t("payroll.runs.fields.tin"), slip.tin],
    [
      t("payroll.runs.fields.pension_number"),
      slip.pensionNumber
        ? [slip.pensionScheme, slip.pensionNumber].filter(Boolean).join(" ")
        : null,
    ],
    [
      t("payroll.runs.fields.account_number"),
      slip.bankAccountNumber
        ? [slip.bankName, slip.bankAccountNumber].filter(Boolean).join(" ")
        : null,
    ],
    [
      t("payroll.payslip_page.period"),
      `${formatCalendarDate(slip.periodStart)} – ${formatCalendarDate(slip.periodEnd)}`,
    ],
    [
      t("payroll.runs.fields.paid_on"),
      slip.paidOn ? formatCalendarDate(slip.paidOn) : null,
    ],
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Button variant="ghost" size="sm" className="-ml-2" asChild>
          <Link to={payRunPath(slip.payRunUniqueId)}>
            <ArrowLeftIcon />
            {t("payroll.payslip_page.back", { run: slip.runNumber })}
          </Link>
        </Button>
        <div className="flex items-center gap-3">
          <PayRunStatusBadge status={slip.runStatus} />
          <PdfButtons path={payslipPdfPath(slip.uniqueId)} />
        </div>
      </div>

      {!final && (
        <p className="text-sm text-amber-600 print:hidden">
          {t("payroll.payslip_page.not_final")}
        </p>
      )}

      <article className="mx-auto max-w-[210mm] space-y-6 rounded-lg border bg-background p-10 text-sm shadow-sm print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <DocumentHeader name={settings.organisationName} />

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-lg font-semibold tracking-widest uppercase">
            {t("payroll.payslip_page.heading", {
              period: periodLabel(slip.period),
            })}
          </h1>
          {!final && (
            <span className="text-xs font-medium tracking-wide text-amber-600 uppercase">
              {t(`payroll.runs.statuses.${slip.runStatus}`)}
            </span>
          )}
        </div>

        <div>
          <div className="text-base font-semibold">{slip.employeeName}</div>
          <table className="mt-2 w-full border-collapse">
            <tbody className="grid gap-x-8 sm:grid-cols-2">
              {facts
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <tr
                    key={label}
                    className="flex justify-between border-b py-1"
                  >
                    <td className="pr-4 text-muted-foreground">{label}</td>
                    <td className="text-right">{value}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <Payslip slip={slip} />

        <div className="flex items-baseline justify-between border-t-2 border-foreground pt-3 text-base font-semibold">
          <span>{t("payroll.payslip.net")}</span>
          <span className="tabular-nums">
            {slip.currency} {amount(slip.net)}
          </span>
        </div>

        <p className="text-xs text-muted-foreground">
          {t("payroll.payslip_page.footer", { run: slip.runNumber })}
        </p>
      </article>
    </div>
  )
}

export default PayslipPage
