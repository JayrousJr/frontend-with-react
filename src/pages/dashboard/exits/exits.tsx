import {
  Link,
  useLoaderData,
  useNavigate,
  useNavigation,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"

import { refLabel } from "@/components/form/refs"
import { DataTable } from "@/components/ui/data-table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatCalendarDate } from "@/lib/format"
import { SEPARATION_REASONS } from "@/services/employees"
import { EXIT_STATUSES, type ExitSummary } from "@/services/exits"
import { employeePath, useValueOptions } from "../employees/utils"
import { EXIT_VIEWS, type ExitsData } from "./loader"
import { ClearanceProgress, ExitStatusBadge } from "./shared"
import { exitPath } from "./utils"

const ExitsPage = () => {
  const { t } = useTranslation()
  const { view, exits } = useLoaderData() as ExitsData
  const navigation = useNavigation()
  const navigate = useNavigate()
  const [params, setSearchParams] = useSearchParams()
  const valueOptions = useValueOptions()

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

  const columns: ColumnDef<ExitSummary>[] = [
    {
      id: "employee",
      header: t("exits.fields.employee"),
      cell: ({ row }) => (
        <div>
          <Link
            to={employeePath(row.original.employee.uniqueId)}
            className="font-medium hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {row.original.employee.fullName}
          </Link>
          <div className="font-mono text-xs text-muted-foreground">
            {row.original.employee.employeeNumber}
          </div>
        </div>
      ),
    },
    {
      id: "position",
      header: t("exits.fields.position"),
      cell: ({ row }) =>
        row.original.position ? (
          <div>
            <div>{row.original.position.name}</div>
            {row.original.orgUnit && (
              <div className="text-xs text-muted-foreground">
                {refLabel(row.original.orgUnit)}
              </div>
            )}
          </div>
        ) : (
          "—"
        ),
    },
    {
      id: "reason",
      header: t("exits.fields.reason"),
      cell: ({ row }) => t(`employees.values.${row.original.reason}`),
    },
    {
      id: "notice",
      header: t("exits.fields.noticeDate"),
      cell: ({ row }) => (
        <div className="tabular-nums">
          {row.original.noticeDate
            ? formatCalendarDate(row.original.noticeDate)
            : "—"}
          {Boolean(row.original.noticeShortfallDays) && (
            <div className="text-xs text-amber-600 dark:text-amber-500">
              {t("exits.notice.short", {
                count: row.original.noticeShortfallDays ?? 0,
              })}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "last",
      header: t("exits.fields.lastWorkingDay"),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatCalendarDate(row.original.lastWorkingDay)}
        </span>
      ),
    },
    {
      id: "clearance",
      header: t("exits.clearance.title"),
      cell: ({ row }) => (
        <ClearanceProgress
          total={row.original.clearanceTotal}
          open={row.original.clearanceOpen}
        />
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => <ExitStatusBadge status={row.original.status} />,
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("exits.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("exits.subtitle")}</p>
      </div>

      <Tabs
        value={view}
        onValueChange={(next) =>
          setParams({ view: next === "open" ? "" : next, page: "" })
        }
      >
        <TabsList variant="line">
          {EXIT_VIEWS.map((v) => (
            <TabsTrigger key={v} value={v}>
              {t(`exits.views.${v}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <DataTable
        columns={columns}
        data={exits.data}
        total={exits.total}
        page={exits.page}
        pageSize={exits.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
        searchPlaceholder={t("exits.search")}
        searchValue={params.get("q") ?? ""}
        onSearch={(value) => setParams({ q: value, page: "" })}
        filters={[
          {
            key: "status",
            label: t("rbac.status"),
            options: EXIT_STATUSES.map((value) => ({
              value,
              label: t(`exits.statuses.${value}`),
            })),
          },
          {
            key: "reason",
            label: t("exits.fields.reason"),
            options: valueOptions(SEPARATION_REASONS),
          },
        ]}
        activeFilters={{
          status: params.get("status") ?? "",
          reason: params.get("reason") ?? "",
        }}
        onFilterChange={(key, value) => setParams({ [key]: value, page: "" })}
        onClearFilters={() =>
          setParams({ q: "", status: "", reason: "", page: "" })
        }
        onRowClick={(row) => navigate(exitPath(row.uniqueId))}
      />
    </div>
  )
}

export default ExitsPage
