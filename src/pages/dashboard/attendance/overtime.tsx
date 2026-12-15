import { useState } from "react"
import {
  Link,
  useLoaderData,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { ClockPlusIcon } from "lucide-react"

import { WaitingFor } from "@/components/approval-panel"
import { MonthPicker } from "@/components/form/month-picker"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/context/auth-context"
import { formatCalendarDate, formatDateTime } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import {
  OVERTIME_STATUSES,
  hours,
  type OvertimeRequest,
} from "@/services/attendance"
import { monthLabel } from "../home/format"
import { OvertimeDialog, OvertimeStepDialog, type Step } from "./dialogs"
import { VIEWS, type OvertimeData } from "./loader"
import { OvertimeStatusBadge } from "./shared"
import { employeeAttendancePath } from "./utils"

const OvertimePage = () => {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { view, overtime, approvals } = useLoaderData() as OvertimeData
  const navigation = useNavigation()
  const revalidator = useRevalidator()
  const [params, setSearchParams] = useSearchParams()
  const [open, setOpen] = useState<{
    overtime: OvertimeRequest
    step: Step
  } | null>(null)
  const [asking, setAsking] = useState(false)
  const canApprove = hasPermission(user, PERMISSIONS.ATTENDANCE.APPROVE)
  const canManage = hasPermission(user, PERMISSIONS.ATTENDANCE.MANAGE)
  const decides = (o: OvertimeRequest) =>
    o.status === "PENDING" &&
    (approvals[o.uniqueId] ? approvals[o.uniqueId].canDecide : o.canDecide)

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

  const num = "text-right tabular-nums"
  const columns: ColumnDef<OvertimeRequest>[] = [
    {
      id: "employee",
      header: t("attendance.cols.employee"),
      cell: ({ row }) => (
        <div>
          <Link
            to={employeeAttendancePath(
              row.original.employee.uniqueId,
              row.original.workDate.slice(0, 7)
            )}
            className="font-medium hover:underline"
          >
            {row.original.employee.fullName}
          </Link>
          <div className="text-xs text-muted-foreground tabular-nums">
            {formatCalendarDate(row.original.workDate)}
          </div>
        </div>
      ),
    },
    {
      id: "category",
      header: t("attendance.fields.category"),
      cell: ({ row }) => (
        <div>
          {t(`attendance.categories.${row.original.category}`)}
          <div className="text-xs text-muted-foreground">
            {t("attendance.overtime.rate", { rate: row.original.ratePercent })}
          </div>
        </div>
      ),
    },
    {
      id: "requested",
      header: () => <div className={num}>{t("attendance.cols.requested")}</div>,
      cell: ({ row }) => (
        <div className={num}>
          {hours(row.original.requestedMinutes)}
          {row.original.extraMinutes != null && (
            <div className="text-xs text-muted-foreground">
              {t("attendance.overtime.extra", {
                hours: hours(row.original.extraMinutes),
              })}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "approved",
      header: () => <div className={num}>{t("attendance.cols.approved")}</div>,
      cell: ({ row }) => (
        <div className={num}>
          {row.original.approvedMinutes != null
            ? hours(row.original.approvedMinutes)
            : "—"}
        </div>
      ),
    },
    {
      id: "period",
      header: t("attendance.fields.pay_period"),
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          {monthLabel(row.original.payPeriod, i18n.language)}
          {row.original.payRunNumber && (
            <div className="text-xs text-muted-foreground">
              {row.original.payRunNumber}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "reason",
      header: t("attendance.fields.reason"),
      cell: ({ row }) => (
        <div className="max-w-64 space-y-1">
          <div className="line-clamp-2">{row.original.reason}</div>
          <div className="text-xs text-muted-foreground">
            {row.original.requestedBy ?? "—"} ·{" "}
            {formatDateTime(row.original.createdAt)}
          </div>
          {row.original.decisionNote && (
            <div className="text-xs text-muted-foreground">
              {row.original.decidedBy}: {row.original.decisionNote}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => <OvertimeStatusBadge status={row.original.status} />,
    },
    {
      id: "waiting",
      header: t("approvals.waiting_for"),
      cell: ({ row }) => (
        <WaitingFor approval={approvals[row.original.uniqueId]} />
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          {decides(row.original) && (
            <>
              <Button
                size="sm"
                onClick={() =>
                  setOpen({ overtime: row.original, step: "approve" })
                }
              >
                {t("attendance.overtime_steps.approve.action")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setOpen({ overtime: row.original, step: "reject" })
                }
              >
                {t("attendance.overtime_steps.reject.action")}
              </Button>
            </>
          )}
          {row.original.canCancel && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setOpen({ overtime: row.original, step: "cancel" })
              }
            >
              {t("attendance.overtime_steps.cancel.action")}
            </Button>
          )}
        </div>
      ),
    },
  ]

  const views = VIEWS.filter((v) => v !== "awaiting" || canApprove)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("attendance.overtime.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("attendance.overtime.subtitle")}
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setAsking(true)}>
            <ClockPlusIcon />
            {t("attendance.register.overtime")}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          value={view}
          onValueChange={(next) =>
            setParams({
              view: next === "all" ? "" : next,
              page: "",
              status: "",
            })
          }
        >
          <TabsList variant="line">
            {views.map((v) => (
              <TabsTrigger key={v} value={v}>
                {t(`attendance.views.${v}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <div className="w-40">
            <MonthPicker
              className="w-full"
              value={params.get("period")}
              onChange={(v) => setParams({ period: v, page: "" })}
            />
          </div>
          {params.get("period") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setParams({ period: "", page: "" })}
            >
              {t("attendance.overtime.all_months")}
            </Button>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={overtime.data}
        total={overtime.total}
        page={overtime.page}
        pageSize={overtime.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
        filters={
          view === "all"
            ? [
                {
                  key: "status",
                  label: t("rbac.status"),
                  options: OVERTIME_STATUSES.map((value) => ({
                    value,
                    label: t(`attendance.overtime_statuses.${value}`),
                  })),
                },
              ]
            : []
        }
        activeFilters={{ status: params.get("status") ?? "" }}
        onFilterChange={(key, value) => setParams({ [key]: value, page: "" })}
        onClearFilters={() => setParams({ status: "", page: "" })}
      />

      {open && (
        <OvertimeStepDialog
          overtime={open.overtime}
          step={open.step}
          onClose={() => setOpen(null)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
      {asking && (
        <OvertimeDialog
          onClose={() => setAsking(false)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
    </div>
  )
}

export default OvertimePage
