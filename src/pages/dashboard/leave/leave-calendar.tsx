import { Link, useLoaderData, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"

import { MonthPicker } from "@/components/form/month-picker"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { cn } from "@/lib/utils"
import type { LeaveRequest } from "@/services/leave"
import { employeePath } from "../employees/utils"
import type { LeaveCalendarData } from "./loader"
import { days as fmtDays, leavePath } from "./utils"

type Row = {
  employee: LeaveRequest["employee"]
  unitName: string | null
  /** Day of month → the request covering it */
  byDay: Map<number, LeaveRequest>
  /** Approved days falling in this month */
  total: number
}

function monthDays(month: string): Date[] {
  const [y, m] = month.split("-").map(Number)
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Array.from(
    { length: count },
    (_, i) => new Date(Date.UTC(y, m - 1, i + 1))
  )
}

function iso(d: Date) {
  return d.toISOString().slice(0, 10)
}

/** Who is away on each day of a month, approved leave solid and pending striped. */
const LeaveCalendarPage = () => {
  const { t, i18n } = useTranslation()
  const { month, requests, types } = useLoaderData() as LeaveCalendarData
  const [params, setParams] = useSearchParams()
  const dates = monthDays(month)
  const weekday = new Intl.DateTimeFormat(i18n.language, {
    weekday: "narrow",
    timeZone: "UTC",
  })

  const rows = new Map<string, Row>()
  for (const r of requests) {
    const row = rows.get(r.employee.uniqueId) ?? {
      employee: r.employee,
      unitName: r.unitName,
      byDay: new Map(),
      total: 0,
    }
    for (const d of dates) {
      const day = iso(d)
      if (day >= r.startDate && day <= r.endDate) {
        row.byDay.set(d.getUTCDate(), r)
        if (r.status === "APPROVED") {
          const half =
            (day === r.startDate && r.startHalf) ||
            (day === r.endDate && r.endHalf)
          row.total += half ? 0.5 : 1
        }
      }
    }
    rows.set(r.employee.uniqueId, row)
  }
  const sorted = [...rows.values()].sort((a, b) =>
    a.employee.fullName.localeCompare(b.employee.fullName)
  )

  function set(key: string, value: string) {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("leave.calendar.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("leave.calendar.subtitle")}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <MonthPicker value={month} onChange={(v) => set("month", v)} />
        <ComboboxSelect
          className="w-56"
          options={[
            { value: "", label: t("leave.calendar.all_types") },
            ...types.map((x) => ({ value: x.uniqueId, label: x.name })),
          ]}
          value={params.get("type") ?? ""}
          onValueChange={(v) => set("type", v)}
        />
        <div className="ml-auto flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm bg-primary" />
            {t("leave.statuses.APPROVED")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm border border-primary bg-primary/25" />
            {t("leave.statuses.PENDING")}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="sticky left-0 z-10 min-w-56 bg-muted px-3 py-2 text-left font-medium">
                {t("leave.fields.employee")}
              </th>
              {dates.map((d) => {
                const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6
                return (
                  <th
                    key={d.getUTCDate()}
                    className={cn(
                      "min-w-7 px-0.5 py-1 text-center font-normal",
                      weekend && "bg-muted text-muted-foreground"
                    )}
                  >
                    <div className="text-muted-foreground">
                      {weekday.format(d)}
                    </div>
                    <div className="font-medium tabular-nums">
                      {d.getUTCDate()}
                    </div>
                  </th>
                )
              })}
              <th className="px-3 py-2 text-right font-medium whitespace-nowrap">
                {t("leave.calendar.days")}
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 && (
              <tr>
                <td
                  colSpan={dates.length + 2}
                  className="px-3 py-10 text-center text-sm text-muted-foreground"
                >
                  {t("leave.calendar.empty")}
                </td>
              </tr>
            )}
            {sorted.map((row) => (
              <tr
                key={row.employee.uniqueId}
                className="border-b last:border-0"
              >
                <td className="sticky left-0 z-10 bg-background px-3 py-1.5">
                  <Link
                    to={employeePath(row.employee.uniqueId)}
                    className="font-medium hover:underline"
                  >
                    {row.employee.fullName}
                  </Link>
                  <div className="text-muted-foreground">
                    {row.unitName ?? row.employee.employeeNumber}
                  </div>
                </td>
                {dates.map((d) => {
                  const r = row.byDay.get(d.getUTCDate())
                  const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6
                  return (
                    <td
                      key={d.getUTCDate()}
                      className={cn("p-0.5", weekend && "bg-muted/60")}
                    >
                      {r && (
                        <Link
                          to={leavePath(r.uniqueId)}
                          title={`${r.leaveType.name} · ${r.number}`}
                          className={cn(
                            "block h-6 rounded-sm",
                            r.status === "APPROVED"
                              ? "bg-primary"
                              : "border border-primary bg-primary/25"
                          )}
                        />
                      )}
                    </td>
                  )
                })}
                <td className="px-3 text-right tabular-nums">
                  {fmtDays(row.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default LeaveCalendarPage
