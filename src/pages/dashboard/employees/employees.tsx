import {
  Link,
  useLoaderData,
  useNavigate,
  useNavigation,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { FileUpIcon, PlusIcon } from "lucide-react"

import { refLabel } from "@/components/form/refs"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { useAuth } from "@/context/auth-context"
import { formatCalendarDate } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { ROUTES } from "@/routes/routeConstants"
import { importPath } from "../imports/utils"
import {
  EMPLOYEE_SORTS,
  EMPLOYEE_STATUSES,
  EMPLOYMENT_TYPES,
  type EmployeeSummary,
} from "@/services/employees"
import type { EmployeesData } from "./loader"
import { Badge } from "@/components/ui/badge"
import { EmployeeStatusBadge } from "./shared"
import { employeePath, useValueOptions } from "./utils"

const EmployeesPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { employees, options } = useLoaderData() as EmployeesData
  const navigation = useNavigation()
  const navigate = useNavigate()
  const [params, setSearchParams] = useSearchParams()
  const valueOptions = useValueOptions()
  const canManage = hasPermission(user, PERMISSIONS.EMPLOYEES.MANAGE)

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

  // No status in the URL means active employees; "ALL" means every status.
  const status = params.get("status") ?? "ACTIVE"

  const columns: ColumnDef<EmployeeSummary>[] = [
    {
      id: "number",
      header: t("employees.fields.employeeNumber"),
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.employeeNumber}
        </span>
      ),
    },
    {
      id: "name",
      header: t("employees.fields.name"),
      cell: ({ row }) => (
        <Link
          to={employeePath(row.original.uniqueId)}
          className="font-medium hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {row.original.lastName}, {row.original.firstName}
          {row.original.middleName ? ` ${row.original.middleName}` : ""}
        </Link>
      ),
    },
    {
      id: "position",
      header: t("employees.fields.position"),
      cell: ({ row }) => row.original.position?.name ?? "—",
    },
    {
      id: "unit",
      header: t("employees.fields.orgUnit"),
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {row.original.orgUnit ? refLabel(row.original.orgUnit) : "—"}
        </span>
      ),
    },
    {
      id: "type",
      header: t("employees.fields.employmentType"),
      cell: ({ row }) =>
        row.original.employmentType
          ? t(`employees.values.${row.original.employmentType}`)
          : "—",
    },
    {
      id: "hireDate",
      header: t("employees.fields.hireDate"),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatCalendarDate(row.original.hireDate)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          <EmployeeStatusBadge status={row.original.status} />
          {row.original.workStatus !== "AT_WORK" && (
            <Badge variant="secondary">
              {t(`employees.values.${row.original.workStatus}`)}
            </Badge>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("employees.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("employees.subtitle")}
          </p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link to={importPath("EMPLOYEES")}>
                <FileUpIcon />
                {t("employees.import_button")}
              </Link>
            </Button>
            <Button asChild>
              <Link to={ROUTES.EMPLOYEE_NEW}>
                <PlusIcon />
                {t("employees.add")}
              </Link>
            </Button>
          </div>
        )}
      </div>

      <DataTable
        columns={columns}
        data={employees.data}
        total={employees.total}
        page={employees.page}
        pageSize={employees.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
        searchPlaceholder={t("employees.search")}
        searchValue={params.get("q") ?? ""}
        onSearch={(value) => setParams({ q: value, page: "" })}
        filters={[
          {
            key: "status",
            label: t("rbac.status"),
            options: EMPLOYEE_STATUSES.map((value) => ({
              value,
              label: t(`employees.status.${value}`),
            })),
          },
          {
            key: "type",
            label: t("employees.fields.employmentType"),
            options: valueOptions(EMPLOYMENT_TYPES),
          },
          {
            key: "unit",
            label: t("employees.fields.orgUnit"),
            options: options.units.map((u) => ({
              value: u.uniqueId,
              label: refLabel(u),
            })),
          },
          {
            key: "sort",
            label: t("employees.sort.label"),
            options: EMPLOYEE_SORTS.map((value) => ({
              value,
              label: t(`employees.sort.${value}`),
            })),
          },
        ]}
        activeFilters={{
          status: status === "ALL" ? "" : status,
          type: params.get("type") ?? "",
          unit: params.get("unit") ?? "",
          sort: params.get("sort") ?? "",
        }}
        onFilterChange={(key, value) =>
          setParams({
            [key]: key === "status" ? value || "ALL" : value,
            page: "",
          })
        }
        onClearFilters={() =>
          setParams({
            q: "",
            status: "",
            type: "",
            unit: "",
            sort: "",
            page: "",
          })
        }
        onRowClick={(row) => navigate(employeePath(row.uniqueId))}
      />
    </div>
  )
}

export default EmployeesPage
