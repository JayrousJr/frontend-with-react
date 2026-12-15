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

import { WaitingFor } from "@/components/approval-panel"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/context/auth-context"
import { formatCalendarDate, formatDateTime } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import {
  CORRECTION_STATUSES,
  type AttendanceCorrection,
} from "@/services/attendance"
import { CorrectionStepDialog, type Step } from "./dialogs"
import { VIEWS, type CorrectionsData } from "./loader"
import { CorrectionStatusBadge } from "./shared"
import { clockText, employeeAttendancePath } from "./utils"

function Change({ before, after }: { before: string; after: string | null }) {
  if (after == null) return <span>{before}</span>
  return (
    <span className="whitespace-nowrap">
      <span className="text-muted-foreground line-through">{before}</span>{" "}
      <span className="font-medium">{after}</span>
    </span>
  )
}

const CorrectionsPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { view, corrections, approvals } = useLoaderData() as CorrectionsData
  const navigation = useNavigation()
  const revalidator = useRevalidator()
  const [params, setSearchParams] = useSearchParams()
  const [open, setOpen] = useState<{
    correction: AttendanceCorrection
    step: Step
  } | null>(null)
  const canApprove = hasPermission(user, PERMISSIONS.ATTENDANCE.APPROVE)
  const decides = (c: AttendanceCorrection) =>
    c.status === "PENDING" &&
    (approvals[c.uniqueId] ? approvals[c.uniqueId].canDecide : c.canDecide)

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

  const columns: ColumnDef<AttendanceCorrection>[] = [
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
      id: "in",
      header: t("attendance.fields.clockIn"),
      cell: ({ row }) => (
        <Change
          before={clockText(row.original.originalIn)}
          after={row.original.requestedIn}
        />
      ),
    },
    {
      id: "out",
      header: t("attendance.fields.clockOut"),
      cell: ({ row }) => (
        <Change
          before={clockText(
            row.original.originalOut,
            row.original.originalOutNextDay
          )}
          after={
            row.original.requestedOut &&
            clockText(
              row.original.requestedOut,
              row.original.requestedOutNextDay
            )
          }
        />
      ),
    },
    {
      id: "reason",
      header: t("attendance.fields.reason"),
      cell: ({ row }) => (
        <div className="max-w-72 space-y-1">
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
      cell: ({ row }) => <CorrectionStatusBadge status={row.original.status} />,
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
                  setOpen({ correction: row.original, step: "approve" })
                }
              >
                {t("attendance.correction_steps.approve.action")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setOpen({ correction: row.original, step: "reject" })
                }
              >
                {t("attendance.correction_steps.reject.action")}
              </Button>
            </>
          )}
          {row.original.canCancel && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setOpen({ correction: row.original, step: "cancel" })
              }
            >
              {t("attendance.correction_steps.cancel.action")}
            </Button>
          )}
        </div>
      ),
    },
  ]

  const views = VIEWS.filter((v) => v !== "awaiting" || canApprove)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("attendance.corrections.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("attendance.corrections.subtitle")}
        </p>
      </div>

      <Tabs
        value={view}
        onValueChange={(next) =>
          setParams({ view: next === "all" ? "" : next, page: "", status: "" })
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

      <DataTable
        columns={columns}
        data={corrections.data}
        total={corrections.total}
        page={corrections.page}
        pageSize={corrections.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
        filters={
          view === "all"
            ? [
                {
                  key: "status",
                  label: t("rbac.status"),
                  options: CORRECTION_STATUSES.map((value) => ({
                    value,
                    label: t(`attendance.correction_statuses.${value}`),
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
        <CorrectionStepDialog
          correction={open.correction}
          step={open.step}
          onClose={() => setOpen(null)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
    </div>
  )
}

export default CorrectionsPage
