import { useState } from "react"
import {
  Link,
  useLoaderData,
  useNavigate,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { ClockPlusIcon, FileUpIcon, PencilLineIcon } from "lucide-react"

import { MonthPicker } from "@/components/form/month-picker"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useAuth } from "@/context/auth-context"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { ROUTES } from "@/routes/routeConstants"
import { hours, type AttendanceSummary } from "@/services/attendance"
import { importPath } from "../imports/utils"
import { OvertimeDialog, RecordDialog } from "./dialogs"
import type { AttendanceData } from "./loader"
import { employeeAttendancePath } from "./utils"

function Count({ value, tone }: { value: number; tone?: "bad" | "warn" }) {
  if (value === 0) return <span className="text-muted-foreground">0</span>
  return (
    <span
      className={
        tone === "bad"
          ? "font-medium text-destructive"
          : tone === "warn"
            ? "font-medium text-amber-700 dark:text-amber-400"
            : undefined
      }
    >
      {value}
    </span>
  )
}

const AttendancePage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { month, sheet, units } = useLoaderData() as AttendanceData
  const navigation = useNavigation()
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const [params, setSearchParams] = useSearchParams()
  const [dialog, setDialog] = useState<"record" | "overtime" | null>(null)
  const canManage = hasPermission(user, PERMISSIONS.ATTENDANCE.MANAGE)

  function setParams(patch: Record<string, string>) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })
  }

  const num = { className: "text-right tabular-nums" }
  const columns: ColumnDef<AttendanceSummary>[] = [
    {
      id: "employee",
      header: t("attendance.cols.employee"),
      cell: ({ row }) => (
        <div>
          <Link
            to={employeeAttendancePath(row.original.employee.uniqueId, month)}
            className="font-medium hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {row.original.employee.fullName}
          </Link>
          <div className="text-xs text-muted-foreground">
            {row.original.unit ?? t("attendance.no_unit")}
          </div>
        </div>
      ),
    },
    {
      id: "scheduled",
      header: () => <div {...num}>{t("attendance.cols.scheduled")}</div>,
      cell: ({ row }) => <div {...num}>{row.original.scheduledDays}</div>,
    },
    {
      id: "present",
      header: () => <div {...num}>{t("attendance.cols.present")}</div>,
      cell: ({ row }) => <div {...num}>{row.original.presentDays}</div>,
    },
    {
      id: "absent",
      header: () => <div {...num}>{t("attendance.cols.absent")}</div>,
      cell: ({ row }) => (
        <div {...num}>
          <Count value={row.original.absentDays} tone="bad" />
        </div>
      ),
    },
    {
      id: "incomplete",
      header: () => <div {...num}>{t("attendance.cols.incomplete")}</div>,
      cell: ({ row }) => (
        <div {...num}>
          <Count value={row.original.incompleteDays} tone="warn" />
        </div>
      ),
    },
    {
      id: "late",
      header: () => <div {...num}>{t("attendance.cols.late")}</div>,
      cell: ({ row }) => (
        <div {...num}>
          <Count value={row.original.lateDays} tone="warn" />
          {row.original.lateMinutes > 0 && (
            <div className="text-xs text-muted-foreground">
              {hours(row.original.lateMinutes)}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "leave",
      header: () => <div {...num}>{t("attendance.cols.leave")}</div>,
      cell: ({ row }) => <div {...num}>{row.original.leaveDays}</div>,
    },
    {
      id: "worked",
      header: () => <div {...num}>{t("attendance.cols.worked")}</div>,
      cell: ({ row }) => (
        <div {...num}>{hours(row.original.workedMinutes)}</div>
      ),
    },
    {
      id: "extra",
      header: () => <div {...num}>{t("attendance.cols.extra")}</div>,
      cell: ({ row }) => (
        <div {...num}>
          {row.original.extraMinutes > 0
            ? hours(row.original.extraMinutes)
            : "—"}
        </div>
      ),
    },
    {
      id: "overtime",
      header: () => <div {...num}>{t("attendance.cols.overtime")}</div>,
      cell: ({ row }) => (
        <div {...num}>
          {row.original.overtimeApprovedMinutes > 0
            ? hours(row.original.overtimeApprovedMinutes)
            : "—"}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("attendance.register.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("attendance.register.subtitle")}
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link to={importPath("ATTENDANCE")}>
                <FileUpIcon />
                {t("attendance.register.import")}
              </Link>
            </Button>
            <Button variant="outline" onClick={() => setDialog("record")}>
              <PencilLineIcon />
              {t("attendance.register.record")}
            </Button>
            <Button onClick={() => setDialog("overtime")}>
              <ClockPlusIcon />
              {t("attendance.register.overtime")}
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 border-y py-2">
        <div className="w-40">
          <MonthPicker
            className="w-full"
            value={month}
            onChange={(v) => setParams({ month: v, page: "" })}
          />
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="att-exceptions"
            checked={params.get("exceptions") === "1"}
            onCheckedChange={(on) =>
              setParams({ exceptions: on ? "1" : "", page: "" })
            }
          />
          <Label htmlFor="att-exceptions">
            {t("attendance.register.exceptions_only")}
          </Label>
        </div>
        <Link
          to={ROUTES.ATTENDANCE_CORRECTIONS}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          {t("attendance.corrections.title")}
        </Link>
        <Link
          to={ROUTES.ATTENDANCE_OVERTIME}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          {t("attendance.overtime.title")}
        </Link>
      </div>

      <DataTable
        columns={columns}
        data={sheet.data}
        total={sheet.total}
        page={sheet.page}
        pageSize={sheet.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
        searchPlaceholder={t("attendance.register.search")}
        searchValue={params.get("q") ?? ""}
        onSearch={(value) => setParams({ q: value, page: "" })}
        filters={[
          { key: "unit", label: t("attendance.cols.unit"), options: units },
        ]}
        activeFilters={{ unit: params.get("unit") ?? "" }}
        onFilterChange={(key, value) => setParams({ [key]: value, page: "" })}
        onClearFilters={() => setParams({ q: "", unit: "", page: "" })}
        onRowClick={(row) =>
          navigate(employeeAttendancePath(row.employee.uniqueId, month))
        }
      />
      <p className="text-xs text-muted-foreground">
        {t("attendance.register.extra_note")}
      </p>

      {dialog === "record" && (
        <RecordDialog
          onClose={() => setDialog(null)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
      {dialog === "overtime" && (
        <OvertimeDialog
          onClose={() => setDialog(null)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
    </div>
  )
}

export default AttendancePage
