import { useTranslation } from "react-i18next"

import { ROUTES } from "@/routes/routeConstants"
import type { PayComponent, PayRate, PayWarning } from "@/services/payroll"

export const payComponentPath = (uniqueId: string) =>
  ROUTES.PAY_COMPONENT_DETAILS.replace(":uniqueId", uniqueId)

export const payRunPath = (uniqueId: string) =>
  ROUTES.PAY_RUN_DETAILS.replace(":uniqueId", uniqueId)

export const payslipPath = (uniqueId: string) =>
  ROUTES.PAYSLIP.replace(":uniqueId", uniqueId)

/**
 * Saves rows as a CSV file. Amounts go out as stored (plain decimals), so
 * a spreadsheet reads them as numbers. The BOM tells Excel it is UTF-8.
 */
export function downloadCsv(
  filename: string,
  header: string[],
  rows: (string | number | null | undefined)[][]
) {
  const quote = (v: string | number | null | undefined) => {
    const text = v == null ? "" : String(v)
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  const csv = [header, ...rows].map((r) => r.map(quote).join(",")).join("\r\n")
  const url = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" })
  )
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

const money = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** An amount with two decimals and no currency, for tables. */
export function amount(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—"
  const n = typeof value === "number" ? value : Number(value)
  return Number.isNaN(n) ? "—" : money.format(n)
}

/** "10%", "0.5%" */
export const percent = (value: string | null | undefined) =>
  value == null ? "—" : `${Number(value)}%`

/** Who a component applies to, e.g. "NSSF members". */
export function useAppliesTo() {
  const { t } = useTranslation()
  return (component: Pick<PayComponent, "eligibility" | "pensionScheme">) =>
    component.eligibility === "PENSION_SCHEME"
      ? t("payroll.eligibility.PENSION_SCHEME_named", {
          scheme: component.pensionScheme,
        })
      : t(`payroll.eligibility.${component.eligibility}`)
}

/** A rate in one line: "10% employee + 10% employer of gross pay". */
export function useRateSummary() {
  const { t } = useTranslation()
  return (rate: PayRate | null | undefined): string => {
    if (!rate) return t("payroll.rates.none")
    const base = t(`payroll.bases_of.${rate.base}`)
    if (rate.method === "BANDS")
      return t("payroll.rates.summary_bands", {
        count: rate.bands.length,
        base,
      })
    const parts: string[] = []
    if (rate.method === "PERCENTAGE") {
      if (rate.employeeRate != null)
        parts.push(
          t("payroll.rates.employee_part", {
            value: percent(rate.employeeRate),
          })
        )
      if (rate.employerRate != null)
        parts.push(
          t("payroll.rates.employer_part", {
            value: percent(rate.employerRate),
          })
        )
      return t("payroll.rates.summary_percent", {
        parts: parts.join(" + "),
        base,
      })
    }
    if (rate.employeeAmount != null)
      parts.push(
        t("payroll.rates.employee_part", { value: amount(rate.employeeAmount) })
      )
    if (rate.employerAmount != null)
      parts.push(
        t("payroll.rates.employer_part", { value: amount(rate.employerAmount) })
      )
    return parts.join(" + ")
  }
}

/** What a warning means, in a sentence. */
export function useWarningText() {
  const { t } = useTranslation()
  return (warning: PayWarning) =>
    t(`payroll.warnings.${warning.code}`, { subject: warning.subject ?? "" })
}

/** "January 2026" for "2026-01", in the interface language. */
export function usePeriodLabel() {
  const { i18n } = useTranslation()
  const format = new Intl.DateTimeFormat(i18n.language, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
  return (period: string) => {
    const [year, month] = period.split("-").map(Number)
    return year && month
      ? format.format(new Date(Date.UTC(year, month - 1, 1)))
      : period
  }
}
