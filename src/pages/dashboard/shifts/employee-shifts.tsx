import { useEffect, useState } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"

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
import { formatCalendarDate, todayIso } from "@/lib/format"
import { fetchEmployeeShifts, type RosterShift } from "@/services/shifts"
import { RosterStatusBadge, ShiftChip } from "./shared"
import { hours, rosterPath } from "./utils"

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** The employee's shifts from a week ago to two months ahead. */
export function EmployeeShiftsPanel({
  employeeUniqueId,
}: {
  employeeUniqueId: string
}) {
  const { t } = useTranslation()
  const [shifts, setShifts] = useState<RosterShift[] | null>(null)
  const [failed, setFailed] = useState(false)
  const today = todayIso()

  useEffect(() => {
    let live = true
    fetchEmployeeShifts(
      employeeUniqueId,
      addDays(today, -7),
      addDays(today, 62)
    )
      .then((data) => live && setShifts(data))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [employeeUniqueId, today])

  if (failed) {
    return <p className="text-sm text-muted-foreground">{t("general_error")}</p>
  }
  if (!shifts) {
    return (
      <p className="text-sm text-muted-foreground">{t("shifts.loading")}</p>
    )
  }

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>{t("shifts.employee.title")}</CardTitle>
        <CardDescription>{t("shifts.employee.subtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        {shifts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("shifts.employee.none")}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("shifts.issues.date")}</TableHead>
                <TableHead>{t("shifts.employee.shift")}</TableHead>
                <TableHead>{t("shifts.types.hours")}</TableHead>
                <TableHead className="text-right">
                  {t("shifts.types.paid")}
                </TableHead>
                <TableHead>{t("shifts.swap.roster")}</TableHead>
                <TableHead>{t("rbac.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shifts.map((s) => (
                <TableRow
                  key={s.uniqueId}
                  className={
                    s.date < today ? "text-muted-foreground" : undefined
                  }
                >
                  <TableCell className="tabular-nums">
                    {formatCalendarDate(s.date)}
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <ShiftChip type={s.shiftType} />
                      {s.shiftType.name}
                    </span>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {s.startTime}–{s.endTime}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.shiftType.kind === "ON_CALL"
                      ? "—"
                      : hours(s.paidMinutes)}
                  </TableCell>
                  <TableCell>
                    <Link
                      to={rosterPath(s.rosterUniqueId)}
                      className="hover:underline"
                    >
                      {s.orgUnitName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <RosterStatusBadge status={s.rosterStatus} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
