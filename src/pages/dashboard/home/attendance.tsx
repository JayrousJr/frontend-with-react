import { useTranslation } from "react-i18next"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ROUTES } from "@/routes/routeConstants"
import { hours } from "@/services/attendance"
import type { AttendanceOverview } from "@/services/dashboard"

import { num } from "./format"
import { Change, Empty, Figure, Figures, Section, Sub } from "./parts"

/** The month so far: days missed, lateness, overtime waiting. */
export function AttendanceSection({
  data,
  period,
}: {
  data: AttendanceOverview
  period: string
}) {
  const { t } = useTranslation()
  const rate = num(data.absenceRate)
  const register = `${ROUTES.ATTENDANCE}?month=${period}`
  return (
    <Section
      id="attendance"
      title={t("dash.attendance.title")}
      description={t("dash.attendance.text")}
    >
      {!data.recorded ? (
        <Empty>{t("dash.attendance.none")}</Empty>
      ) : (
        <>
          <Figures>
            <Figure
              label={t("dash.attendance.absence_rate")}
              value={`${rate.toFixed(1)}%`}
              to={`${register}&exceptions=1`}
              note={
                data.absenceRatePrevious != null ? (
                  <Change
                    now={rate}
                    before={num(data.absenceRatePrevious)}
                    goodWhen="down"
                    format={(n) => `${n.toFixed(1)} pts`}
                    label={t("dash.attendance.vs_last")}
                  />
                ) : undefined
              }
            />
            <Figure
              label={t("dash.attendance.absent_days")}
              value={data.absentDays}
              to={`${register}&exceptions=1`}
              note={
                <span className="text-muted-foreground">
                  {t("dash.attendance.of_due", { count: data.scheduledDays })}
                </span>
              }
            />
            <Figure
              label={t("dash.attendance.late_days")}
              value={data.lateDays}
              to={`${register}&exceptions=1`}
              note={
                data.lateMinutes > 0 ? (
                  <span className="text-muted-foreground">
                    {t("dash.attendance.late_total", {
                      hours: hours(data.lateMinutes),
                    })}
                  </span>
                ) : undefined
              }
            />
            <Figure
              label={t("dash.attendance.missing_times")}
              value={data.incompleteDays}
              to={`${register}&exceptions=1`}
            />
            <Figure
              label={t("dash.attendance.overtime")}
              value={hours(data.overtimeApprovedMinutes)}
              to={`${ROUTES.ATTENDANCE_OVERTIME}?period=${period}`}
              note={
                data.overtimePending > 0 ? (
                  <span className="text-muted-foreground">
                    {t("dash.attendance.overtime_waiting", {
                      count: data.overtimePending,
                      hours: hours(data.overtimePendingMinutes),
                    })}
                  </span>
                ) : undefined
              }
            />
          </Figures>
          {data.byUnit.length > 0 && (
            <Sub title={t("dash.attendance.by_unit")}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("dash.cols.unit")}</TableHead>
                    <TableHead className="text-right">
                      {t("dash.attendance.due")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("dash.attendance.absent")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("dash.attendance.late")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("dash.attendance.absence_rate")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.byUnit.map((u) => (
                    <TableRow key={u.unit}>
                      <TableCell>{u.unit || t("dash.unassigned")}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {u.scheduled}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {u.absent}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {u.late}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {num(u.absenceRate).toFixed(1)}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Sub>
          )}
        </>
      )}
      {data.correctionsPending > 0 && (
        <p className="text-sm text-muted-foreground">
          {t("dash.attendance.corrections_waiting", {
            count: data.correctionsPending,
          })}
        </p>
      )}
    </Section>
  )
}
