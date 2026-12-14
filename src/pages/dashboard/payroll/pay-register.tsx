import { useState } from "react"
import {
  Link,
  useLoaderData,
  useNavigation,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import { AlertTriangleIcon } from "lucide-react"

import { MonthPicker } from "@/components/form/month-picker"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCalendarDate } from "@/lib/format"
import { ROUTES } from "@/routes/routeConstants"
import {
  BASIC_CODE,
  PERIOD_PATTERN,
  type PayPreview,
  type PayRegister,
} from "@/services/payroll"
import { employeePath } from "../employees/utils"
import { PayWarnings, Payslip } from "./shared"
import { amount } from "./utils"

const PayRegisterPage = () => {
  const { t } = useTranslation()
  const register = useLoaderData() as PayRegister
  const navigation = useNavigation()
  const [, setParams] = useSearchParams()
  const [open, setOpen] = useState<PayPreview | null>(null)
  const loading = navigation.state === "loading"

  const summary: [string, string][] = [
    ["gross", register.gross],
    ["deductions", register.totalDeductions],
    ["net", register.net],
    ["employer", register.employerContributions],
    ["cost", register.employerCost],
  ]
  const withWarnings = register.rows.filter((r) => r.warnings.length > 0).length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("payroll.register.title")}
          </h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {t("payroll.register.subtitle")}
          </p>
        </div>
        <div className="space-y-1">
          <label htmlFor="period" className="block text-sm font-medium">
            {t("payroll.register.period")}
          </label>
          <MonthPicker
            id="period"
            value={register.period}
            onChange={(value) => {
              if (PERIOD_PATTERN.test(value)) setParams({ period: value })
            }}
          />
        </div>
      </div>

      <PayWarnings
        warnings={register.warnings}
        title={t("payroll.register.setup_warnings")}
      />

      <Card>
        <CardHeader>
          <CardTitle>
            {t("payroll.register.summary", {
              from: formatCalendarDate(register.periodStart),
              to: formatCalendarDate(register.periodEnd),
            })}
          </CardTitle>
          <CardDescription>
            {t("payroll.register.summary_text", {
              count: register.headcount,
              currency: register.currency,
            })}
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("payroll.register.employees")}</TableHead>
                {summary.map(([key]) => (
                  <TableHead key={key} className="text-right">
                    {t(`payroll.register.totals.${key}`)}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="hover:bg-transparent">
                <TableCell className="tabular-nums">
                  {register.headcount}
                </TableCell>
                {summary.map(([key, value]) => (
                  <TableCell
                    key={key}
                    className="text-right font-medium tabular-nums"
                  >
                    {amount(value)}
                  </TableCell>
                ))}
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>{t("payroll.register.employees")}</CardTitle>
            <CardDescription>
              {withWarnings > 0
                ? t("payroll.register.with_warnings", { count: withWarnings })
                : t("payroll.register.click_row")}
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table className={loading ? "opacity-60" : undefined}>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("payroll.register.employee")}</TableHead>
                  <TableHead className="text-right">
                    {t("payroll.register.totals.gross")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("payroll.register.totals.deductions")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("payroll.register.totals.net")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("payroll.register.totals.cost")}
                  </TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {register.rows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-6 text-center text-muted-foreground"
                    >
                      {t("payroll.register.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  register.rows.map((row) => (
                    <TableRow
                      key={`${row.employeeUniqueId}-${row.daysPaid}`}
                      className="cursor-pointer"
                      onClick={() => setOpen(row)}
                    >
                      <TableCell>
                        <Link
                          to={employeePath(row.employeeUniqueId)}
                          className="font-medium hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {row.employeeName}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {row.employeeNumber}
                          {row.positionTitle && ` · ${row.positionTitle}`}
                          {row.daysPaid < row.daysInPeriod &&
                            ` · ${t("payroll.register.days", {
                              days: row.daysPaid,
                              of: row.daysInPeriod,
                            })}`}
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {amount(row.gross)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {amount(row.totalDeductions)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {amount(row.net)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {amount(row.employerCost)}
                      </TableCell>
                      <TableCell className="text-right">
                        {row.warnings.length > 0 && (
                          <Badge
                            variant="outline"
                            className="gap-1 text-amber-600"
                          >
                            <AlertTriangleIcon className="size-3" />
                            {row.warnings.length}
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("payroll.register.by_component")}</CardTitle>
            <CardDescription>
              <Link to={ROUTES.PAY_COMPONENTS} className="hover:underline">
                {t("payroll.components.title")}
              </Link>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("payroll.payslip.item")}</TableHead>
                  <TableHead className="text-right">
                    {t("payroll.register.count")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("payroll.payslip.amount", {
                      currency: register.currency,
                    })}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {register.components.map((c) => (
                  <TableRow key={`${c.section}-${c.code}`}>
                    <TableCell>
                      {c.code === BASIC_CODE
                        ? t("payroll.payslip.basic")
                        : c.name}
                      <div className="text-xs text-muted-foreground">
                        {t(`payroll.sections.${c.section}`)}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {c.count}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {amount(c.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={2}>
                    {t("payroll.register.totals.net")}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {amount(register.net)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </CardContent>
        </Card>
      </div>

      <p className="text-sm text-muted-foreground">
        {t("payroll.register.simulation_note")}
      </p>

      {open && (
        <Dialog open onOpenChange={(o) => !o && setOpen(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>{open.employeeName}</DialogTitle>
              <DialogDescription>
                {[
                  open.employeeNumber,
                  open.positionTitle,
                  open.contractNumber,
                  t("payroll.register.summary", {
                    from: formatCalendarDate(open.periodStart),
                    to: formatCalendarDate(open.periodEnd),
                  }),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </DialogDescription>
            </DialogHeader>
            <Payslip slip={open} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

export default PayRegisterPage
