import { useState } from "react"
import {
  Link,
  useLoaderData,
  useRevalidator,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"

import { MonthPicker } from "@/components/form/month-picker"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAuth } from "@/context/auth-context"
import { formatCalendarDate } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import { hours, type AttendanceDay } from "@/services/attendance"
import { employeePath } from "../employees/utils"
import { CorrectionDialog, OvertimeDialog, RecordDialog } from "./dialogs"
import type { EmployeeAttendanceData } from "./loader"
import { DayStatusText } from "./shared"
import { clockText } from "./utils"

type Open =
  | { kind: "record" | "correct"; day: AttendanceDay }
  | { kind: "overtime"; day?: AttendanceDay }

const SOURCE_KEYS = {
  IMPORT: "attendance.sources.IMPORT",
  MANUAL: "attendance.sources.MANUAL",
  CORRECTION: "attendance.sources.CORRECTION",
} as const

const EmployeeAttendancePage = () => {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { month, employee, days } = useLoaderData() as EmployeeAttendanceData
  const revalidator = useRevalidator()
  const [, setSearchParams] = useSearchParams()
  const [open, setOpen] = useState<Open | null>(null)
  const canManage = hasPermission(user, PERMISSIONS.ATTENDANCE.MANAGE)
  const ref = {
    uniqueId: employee.uniqueId,
    fullName: employee.fullName,
    employeeNumber: employee.employeeNumber,
  }
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: "short" })
  const sum = (f: (d: AttendanceDay) => number) =>
    days.reduce((total, d) => total + f(d), 0)
  const num = "text-right tabular-nums"

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {employee.fullName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {employee.employeeNumber} ·{" "}
            <Link
              to={employeePath(employee.uniqueId)}
              className="hover:underline"
            >
              {t("attendance.employee.profile")}
            </Link>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-40">
            <MonthPicker
              className="w-full"
              value={month}
              onChange={(v) => setSearchParams({ month: v })}
            />
          </div>
          {canManage && (
            <Button
              variant="outline"
              onClick={() => setOpen({ kind: "overtime" })}
            >
              {t("attendance.register.overtime")}
            </Button>
          )}
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("attendance.cols.date")}</TableHead>
            <TableHead>{t("attendance.cols.status")}</TableHead>
            <TableHead>{t("attendance.cols.schedule")}</TableHead>
            <TableHead>{t("attendance.fields.clockIn")}</TableHead>
            <TableHead>{t("attendance.fields.clockOut")}</TableHead>
            <TableHead className="text-right">
              {t("attendance.cols.worked")}
            </TableHead>
            <TableHead className="text-right">
              {t("attendance.cols.late")}
            </TableHead>
            <TableHead className="text-right">
              {t("attendance.cols.early")}
            </TableHead>
            <TableHead className="text-right">
              {t("attendance.cols.extra")}
            </TableHead>
            <TableHead className="text-right">
              {t("attendance.cols.overtime")}
            </TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {days.map((d) => {
            const quiet = d.status === "REST" || d.status === "UPCOMING"
            const past = d.status !== "UPCOMING"
            const hasTimes = Boolean(d.clockIn || d.clockOut)
            return (
              <TableRow
                key={d.date}
                className={cn(quiet && "text-muted-foreground")}
              >
                <TableCell className="whitespace-nowrap tabular-nums">
                  <span className="inline-block w-10 text-muted-foreground">
                    {weekday.format(new Date(`${d.date}T12:00:00`))}
                  </span>
                  {formatCalendarDate(d.date)}
                </TableCell>
                <TableCell>
                  <DayStatusText status={d.status} />
                  {(d.holiday || d.leaveType) && (
                    <div className="text-xs text-muted-foreground">
                      {d.holiday ?? d.leaveType}
                    </div>
                  )}
                  {d.correctionPending && (
                    <div className="text-xs text-amber-700 dark:text-amber-400">
                      {t("attendance.employee.correction_pending")}
                    </div>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {d.scheduledStart
                    ? `${d.scheduledStart}–${clockText(d.scheduledEnd, d.scheduledOvernight)}`
                    : "—"}
                  {d.rostered && (
                    <div className="text-xs text-muted-foreground">
                      {t("attendance.employee.rostered")}
                    </div>
                  )}
                </TableCell>
                <TableCell className="tabular-nums">
                  {clockText(d.clockIn)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {clockText(d.clockOut, d.clockOutNextDay)}
                  {d.source && d.source !== "IMPORT" && (
                    <div
                      className="text-xs text-muted-foreground"
                      title={d.note ?? undefined}
                    >
                      {t(SOURCE_KEYS[d.source])}
                    </div>
                  )}
                </TableCell>
                <TableCell className={num}>
                  {d.workedMinutes > 0 ? hours(d.workedMinutes) : "—"}
                  {d.tooLong && (
                    <div className="text-xs text-destructive">
                      {t("attendance.employee.too_long")}
                    </div>
                  )}
                </TableCell>
                <TableCell className={num}>
                  {d.lateMinutes > 0 ? hours(d.lateMinutes) : "—"}
                </TableCell>
                <TableCell className={num}>
                  {d.earlyMinutes > 0 ? hours(d.earlyMinutes) : "—"}
                </TableCell>
                <TableCell className={num}>
                  {d.extraMinutes > 0 ? hours(d.extraMinutes) : "—"}
                </TableCell>
                <TableCell className={num}>
                  {d.overtimeApprovedMinutes > 0
                    ? hours(d.overtimeApprovedMinutes)
                    : "—"}
                  {d.overtimeRequestedMinutes > 0 && (
                    <div className="text-xs text-muted-foreground">
                      {t("attendance.employee.asked", {
                        hours: hours(d.overtimeRequestedMinutes),
                      })}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  {canManage && past && (
                    <div className="flex justify-end gap-1">
                      {!hasTimes && d.status !== "INCOMPLETE" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setOpen({ kind: "record", day: d })}
                        >
                          {t("attendance.employee.record")}
                        </Button>
                      ) : (
                        !d.correctionPending && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setOpen({ kind: "correct", day: d })}
                          >
                            {t("attendance.employee.correct")}
                          </Button>
                        )
                      )}
                      {d.extraMinutes >
                        d.overtimeApprovedMinutes +
                          d.overtimeRequestedMinutes && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setOpen({ kind: "overtime", day: d })}
                        >
                          {t("attendance.employee.ask_overtime")}
                        </Button>
                      )}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={5}>{t("attendance.employee.totals")}</TableCell>
            <TableCell className={num}>
              {hours(sum((d) => d.workedMinutes))}
            </TableCell>
            <TableCell className={num}>
              {hours(sum((d) => d.lateMinutes))}
            </TableCell>
            <TableCell className={num}>
              {hours(sum((d) => d.earlyMinutes))}
            </TableCell>
            <TableCell className={num}>
              {hours(sum((d) => d.extraMinutes))}
            </TableCell>
            <TableCell className={num}>
              {hours(sum((d) => d.overtimeApprovedMinutes))}
            </TableCell>
            <TableCell />
          </TableRow>
        </TableFooter>
      </Table>
      {days.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {t("attendance.employee.not_employed")}
        </p>
      )}

      {open?.kind === "record" && (
        <RecordDialog
          employee={ref}
          date={open.day.date}
          onClose={() => setOpen(null)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
      {open?.kind === "correct" && (
        <CorrectionDialog
          employee={ref}
          day={open.day}
          onClose={() => setOpen(null)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
      {open?.kind === "overtime" && (
        <OvertimeDialog
          employee={ref}
          day={open.day}
          onClose={() => setOpen(null)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
    </div>
  )
}

export default EmployeeAttendancePage
