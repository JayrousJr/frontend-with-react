import { useState } from "react"
import {
  Link,
  useLoaderData,
  useNavigate,
  useNavigation,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/context/auth-context"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { LEAVE_STATUSES, type LeaveRequest } from "@/services/leave"
import { employeePath } from "../employees/utils"
import { LEAVE_VIEWS, type LeaveRequestsData } from "./loader"
import { LeaveRequestDialog } from "./request-dialog"
import { LeaveDates, LeaveStatusBadge } from "./shared"
import { days, leavePath } from "./utils"

const LeaveRequestsPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { view, requests, types } = useLoaderData() as LeaveRequestsData
  const navigation = useNavigation()
  const navigate = useNavigate()
  const [params, setSearchParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const canManage = hasPermission(user, PERMISSIONS.LEAVE.MANAGE)
  const canApprove = hasPermission(user, PERMISSIONS.LEAVE.APPROVE)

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

  const columns: ColumnDef<LeaveRequest>[] = [
    {
      id: "number",
      header: t("leave.fields.number"),
      cell: ({ row }) => (
        <span className="font-mono text-xs">{row.original.number}</span>
      ),
    },
    {
      id: "employee",
      header: t("leave.fields.employee"),
      cell: ({ row }) => (
        <div>
          <Link
            to={employeePath(row.original.employee.uniqueId)}
            className="font-medium hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {row.original.employee.fullName}
          </Link>
          <div className="text-xs text-muted-foreground">
            {[row.original.employee.employeeNumber, row.original.unitName]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </div>
      ),
    },
    {
      id: "type",
      header: t("leave.fields.type"),
      cell: ({ row }) => row.original.leaveType.name,
    },
    {
      id: "dates",
      header: t("leave.fields.dates"),
      cell: ({ row }) => <LeaveDates request={row.original} />,
    },
    {
      id: "days",
      header: () => <div className="text-right">{t("leave.fields.days")}</div>,
      cell: ({ row }) => (
        <div className="text-right tabular-nums">{days(row.original.days)}</div>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => <LeaveStatusBadge status={row.original.status} />,
    },
  ]

  const views = LEAVE_VIEWS.filter((v) => v !== "awaiting" || canApprove)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("leave.title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("leave.subtitle")}</p>
        </div>
        {canManage && (
          <Button onClick={() => setAdding(true)}>
            <PlusIcon />
            {t("leave.form.new_title")}
          </Button>
        )}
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
              {t(`leave.views.${v}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <DataTable
        columns={columns}
        data={requests.data}
        total={requests.total}
        page={requests.page}
        pageSize={requests.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
        searchPlaceholder={t("leave.search")}
        searchValue={params.get("q") ?? ""}
        onSearch={(value) => setParams({ q: value, page: "" })}
        filters={[
          ...(view === "all"
            ? [
                {
                  key: "status",
                  label: t("rbac.status"),
                  options: LEAVE_STATUSES.map((value) => ({
                    value,
                    label: t(`leave.statuses.${value}`),
                  })),
                },
              ]
            : []),
          {
            key: "type",
            label: t("leave.fields.type"),
            options: types.map((x) => ({ value: x.uniqueId, label: x.name })),
          },
        ]}
        activeFilters={{
          status: params.get("status") ?? "",
          type: params.get("type") ?? "",
        }}
        onFilterChange={(key, value) => setParams({ [key]: value, page: "" })}
        onClearFilters={() =>
          setParams({ q: "", status: "", type: "", page: "" })
        }
        onRowClick={(row) => navigate(leavePath(row.uniqueId))}
      />

      {adding && (
        <LeaveRequestDialog
          types={types}
          onClose={() => setAdding(false)}
          onSaved={(uniqueId) => navigate(leavePath(uniqueId))}
        />
      )}
    </div>
  )
}

export default LeaveRequestsPage
