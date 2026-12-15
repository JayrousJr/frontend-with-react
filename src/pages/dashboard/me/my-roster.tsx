import { useLoaderData, useNavigation, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"

import { MonthPicker } from "@/components/form/month-picker"
import { DataTable } from "@/components/ui/data-table"
import { formatCalendarDate } from "@/lib/format"
import type { RosterShift } from "@/services/shifts"
import { hours } from "../shifts/utils"
import type { MyRosterData } from "./loader"

const MyRosterPage = () => {
  const { t } = useTranslation()
  const { month, shifts } = useLoaderData() as MyRosterData
  const navigation = useNavigation()
  const [, setSearchParams] = useSearchParams()

  const columns: ColumnDef<RosterShift>[] = [
    {
      id: "date",
      header: t("me.roster.date"),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatCalendarDate(row.original.date)}
        </span>
      ),
    },
    {
      id: "shift",
      header: t("me.roster.shift"),
      cell: ({ row }) => (
        <span className="flex items-center gap-2">
          <span
            aria-hidden
            className="size-3 rounded-sm"
            style={{ backgroundColor: row.original.shiftType.colour }}
          />
          {row.original.shiftType.name}
        </span>
      ),
    },
    {
      id: "time",
      header: t("me.roster.time"),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.startTime}–{row.original.endTime}
          {row.original.overnight && (
            <span className="text-muted-foreground">
              {" "}
              ({t("me.roster.next_day")})
            </span>
          )}
        </span>
      ),
    },
    {
      id: "hours",
      header: () => <div className="text-right">{t("me.roster.hours")}</div>,
      cell: ({ row }) => (
        <div className="text-right tabular-nums">
          {hours(row.original.paidMinutes)}
        </div>
      ),
    },
    {
      id: "unit",
      header: t("me.roster.unit"),
      cell: ({ row }) => row.original.orgUnitName,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("me.roster.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("me.roster.subtitle")}
          </p>
        </div>
        <div className="w-44">
          <MonthPicker
            className="w-full"
            value={month}
            onChange={(v) =>
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev)
                if (v) next.set("month", v)
                else next.delete("month")
                return next
              })
            }
          />
        </div>
      </div>
      <DataTable
        columns={columns}
        data={shifts}
        total={shifts.length}
        page={1}
        pageSize={Math.max(shifts.length, 31)}
        isLoading={navigation.state === "loading"}
        onPageChange={() => {}}
        onPageSizeChange={() => {}}
      />
    </div>
  )
}

export default MyRosterPage
