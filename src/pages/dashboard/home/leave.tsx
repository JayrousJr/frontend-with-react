import { Link } from "react-router"
import { useTranslation } from "react-i18next"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ROUTES } from "@/routes/routeConstants"
import type { LeaveEntry, LeaveOverview } from "@/services/dashboard"

import { Empty, Figure, Figures, Section, Sub, Tag } from "./parts"
import { num } from "./format"

const MAX_ROWS = 25

function days(start: string, end: string): string[] {
  const out: string[] = []
  const d = new Date(`${start}T00:00:00`)
  const last = new Date(`${end}T00:00:00`)
  while (d <= last) {
    out.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
    )
    d.setDate(d.getDate() + 1)
  }
  return out
}

/**
 * Who is away on which day of the month: one row per person, one column per
 * day. Approved leave is solid, requests still waiting are outlined.
 */
function LeaveCalendar({
  entries,
  start,
  end,
  today,
}: {
  entries: LeaveEntry[]
  start: string
  end: string
  today: string
}) {
  const { t, i18n } = useTranslation()
  const month = days(start, end)
  const people = new Map<
    string,
    { name: string; unit: string | null; entries: LeaveEntry[] }
  >()
  for (const e of entries) {
    const row = people.get(e.employeeUniqueId) ?? {
      name: e.employee,
      unit: e.unit,
      entries: [],
    }
    row.entries.push(e)
    people.set(e.employeeUniqueId, row)
  }
  const rows = [...people.entries()]
  const awayPerDay = month.map(
    (day) =>
      entries.filter(
        (e) => e.status === "APPROVED" && e.startDate <= day && e.endDate >= day
      ).length
  )
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: "narrow" })

  if (rows.length === 0) return <Empty>{t("dash.leave.calendar_empty")}</Empty>
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 min-w-44 bg-background py-1 pr-3 text-left font-medium">
              {t("dash.cols.employee")}
            </th>
            {month.map((day) => {
              const date = new Date(`${day}T00:00:00`)
              const weekend = date.getDay() === 0 || date.getDay() === 6
              return (
                <th
                  key={day}
                  className={cn(
                    "w-6 min-w-6 py-1 text-center font-normal tabular-nums",
                    weekend
                      ? "text-muted-foreground/60"
                      : "text-muted-foreground",
                    day === today && "font-semibold text-foreground"
                  )}
                >
                  <div>{weekday.format(date)}</div>
                  <div>{date.getDate()}</div>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, MAX_ROWS).map(([id, row]) => (
            <tr key={id} className="border-t">
              <td className="sticky left-0 z-10 bg-background py-1 pr-3">
                <Link to={`/employees/${id}`} className="hover:underline">
                  {row.name}
                </Link>
                {row.unit && (
                  <div className="text-muted-foreground">{row.unit}</div>
                )}
              </td>
              {month.map((day) => {
                const hit = row.entries.find(
                  (e) => e.startDate <= day && e.endDate >= day
                )
                const weekend = [0, 6].includes(
                  new Date(`${day}T00:00:00`).getDay()
                )
                return (
                  <td
                    key={day}
                    className={cn(
                      "h-7 p-0.5",
                      weekend && "bg-muted/40",
                      day === today && "bg-primary/5"
                    )}
                  >
                    {hit && (
                      <Link
                        to={`/leave/${hit.uniqueId}`}
                        title={`${hit.leaveType}: ${formatDate(hit.startDate)} – ${formatDate(hit.endDate)} (${t(`dash.leave.status.${hit.status}`)})`}
                        className={cn(
                          "block h-full w-full rounded-[2px]",
                          hit.status === "APPROVED"
                            ? "bg-foreground/70"
                            : "border border-dashed border-foreground/50 bg-foreground/10"
                        )}
                      />
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
          <tr className="border-t">
            <td className="sticky left-0 z-10 bg-background py-1 pr-3 text-muted-foreground">
              {t("dash.leave.away")}
            </td>
            {awayPerDay.map((n, i) => (
              <td
                key={month[i]}
                className="text-center text-muted-foreground tabular-nums"
              >
                {n || ""}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-[2px] bg-foreground/70" />
          {t("dash.leave.status.APPROVED")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-[2px] border border-dashed border-foreground/50 bg-foreground/10" />
          {t("dash.leave.status.PENDING")}
        </span>
        {rows.length > MAX_ROWS && (
          <Link
            to={ROUTES.LEAVE_CALENDAR}
            className="text-primary hover:underline"
          >
            {t("dash.leave.more_people", { count: rows.length - MAX_ROWS })}
          </Link>
        )}
      </div>
    </div>
  )
}

export function LeaveSection({
  data,
  start,
  end,
  asOf,
}: {
  data: LeaveOverview
  start: string
  end: string
  asOf: string
}) {
  const { t } = useTranslation()
  const atRisk = data.units.filter((u) => u.atRisk)

  return (
    <Section
      id="leave"
      title={t("dash.leave.title")}
      description={
        atRisk.length > 0
          ? t("dash.leave.risk_summary", {
              count: atRisk.length,
              units: atRisk
                .map((u) => u.unit || t("dash.unassigned"))
                .join(", "),
            })
          : t("dash.leave.text")
      }
    >
      <Figures>
        <Figure
          label={t("dash.leave.pending")}
          value={data.pending}
          to={ROUTES.LEAVE}
          note={
            data.oldestPendingDays !== null && data.pending > 0 ? (
              <span
                className={
                  data.oldestPendingDays >= 5
                    ? "text-destructive"
                    : "text-muted-foreground"
                }
              >
                {t("dash.leave.oldest", { count: data.oldestPendingDays })}
              </span>
            ) : undefined
          }
        />
        <Figure
          label={t("dash.leave.on_leave")}
          value={data.onLeave}
          to={ROUTES.LEAVE_CALENDAR}
        />
        <Figure
          label={t("dash.leave.upcoming")}
          value={data.upcoming}
          to={ROUTES.LEAVE_CALENDAR}
        />
        <Figure
          label={t("dash.leave.annual_taken")}
          value={num(data.annualDaysTaken).toLocaleString()}
          to={ROUTES.LEAVE_BALANCES}
          note={
            <span className="text-muted-foreground">
              {t("dash.leave.balances_link")}
            </span>
          }
        />
      </Figures>

      <Sub title={t("dash.leave.availability")}>
        {data.units.length === 0 ? (
          <Empty>{t("dash.nobody")}</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("dash.cols.unit")}</TableHead>
                <TableHead className="text-right">
                  {t("dash.cols.people")}
                </TableHead>
                <TableHead className="text-right">
                  {t("dash.leave.away_today")}
                </TableHead>
                <TableHead className="text-right">
                  {t("dash.leave.peak")}
                </TableHead>
                <TableHead>{t("dash.leave.peak_day")}</TableHead>
                <TableHead className="text-right">
                  {t("dash.leave.with_pending")}
                </TableHead>
                <TableHead className="text-right">
                  {t("dash.leave.days_per_head")}
                </TableHead>
                <TableHead>{t("dash.cols.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.units.map((u) => {
                const atWork = u.headcount - u.peakAway
                return (
                  <TableRow key={u.unitUniqueId ?? u.unit}>
                    <TableCell className="whitespace-normal">
                      {u.unit || t("dash.unassigned")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {u.headcount}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {u.awayToday}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {u.peakAway}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {u.peakDay ? formatDate(u.peakDay) : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {u.peakWithPending}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {num(u.annualDaysPerHead).toFixed(1)}
                    </TableCell>
                    <TableCell>
                      {u.atRisk ? (
                        <Tag tone="bad">
                          {t("dash.leave.at_risk", {
                            count: atWork,
                            total: u.headcount,
                          })}
                        </Tag>
                      ) : u.peakWithPending > u.peakAway &&
                        (u.headcount - u.peakWithPending) * 4 <
                          u.headcount * 3 ? (
                        <Tag tone="warn">
                          {t("dash.leave.risk_if_approved")}
                        </Tag>
                      ) : (
                        <Tag>{t("dash.leave.covered")}</Tag>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Sub>

      <Sub
        title={t("dash.leave.calendar")}
        aside={
          <Link
            to={ROUTES.LEAVE_CALENDAR}
            className="text-primary hover:underline"
          >
            {t("dash.leave.full_calendar")}
          </Link>
        }
      >
        <LeaveCalendar
          entries={data.calendar}
          start={start}
          end={end}
          today={asOf}
        />
      </Sub>
    </Section>
  )
}
