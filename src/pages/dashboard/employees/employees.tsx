import {
  Link,
  useLoaderData,
  useNavigate,
  useNavigation,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { useState } from "react"
import { toast } from "sonner"
import { FileUpIcon, KeyRoundIcon, PlusIcon } from "lucide-react"

import { refLabel } from "@/components/form/refs"
import { FormDialog } from "@/components/form/form-kit"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import { createEmployeeLogins, type SkippedLogin } from "@/services/me"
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
  const canCreateLogins = hasPermission(user, PERMISSIONS.USERS.CREATE)
  // Picked employees, kept across pages and searches.
  const [picked, setPicked] = useState<Map<string, string>>(new Map())
  const [logins, setLogins] = useState<
    | { step: "confirm" }
    | { step: "done"; message: string; skipped: SkippedLogin[] }
    | null
  >(null)
  const [busy, setBusy] = useState(false)

  function toggle(e: EmployeeSummary, on: boolean) {
    setPicked((prev) => {
      const next = new Map(prev)
      if (on) next.set(e.uniqueId, e.fullName)
      else next.delete(e.uniqueId)
      return next
    })
  }

  async function makeLogins() {
    setBusy(true)
    try {
      const out = await createEmployeeLogins([...picked.keys()])
      toast.success(out.message)
      setPicked(new Map())
      setLogins({ step: "done", message: out.message, skipped: out.skipped })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }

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

  const pageIds = employees.data.map((e) => e.uniqueId)
  const allPicked = pageIds.length > 0 && pageIds.every((id) => picked.has(id))
  const selectColumn: ColumnDef<EmployeeSummary> = {
    id: "pick",
    header: () => (
      <Checkbox
        aria-label={t("employees.logins.pick_page")}
        checked={allPicked}
        onCheckedChange={(on) =>
          employees.data.forEach((e) => toggle(e, on === true))
        }
      />
    ),
    cell: ({ row }) => (
      <div onClick={(e) => e.stopPropagation()}>
        <Checkbox
          aria-label={row.original.fullName}
          checked={picked.has(row.original.uniqueId)}
          onCheckedChange={(on) => toggle(row.original, on === true)}
        />
      </div>
    ),
  }

  const columns: ColumnDef<EmployeeSummary>[] = [
    ...(canCreateLogins ? [selectColumn] : []),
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
        {(canManage || canCreateLogins) && (
          <div className="flex flex-wrap gap-2">
            {canCreateLogins && (
              <Button
                variant="outline"
                disabled={picked.size === 0}
                onClick={() => setLogins({ step: "confirm" })}
              >
                <KeyRoundIcon />
                {t("employees.logins.button", { count: picked.size })}
              </Button>
            )}
            {canManage && (
              <>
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
              </>
            )}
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

      {logins?.step === "confirm" && (
        <FormDialog
          title={t("employees.logins.title")}
          description={t("employees.logins.text", { count: picked.size })}
          onClose={() => setLogins(null)}
          onSubmit={(e) => {
            e.preventDefault()
            void makeLogins()
          }}
          isSubmitting={busy}
          submitLabel={t("employees.logins.create")}
        >
          <p className="text-sm text-muted-foreground">
            {[...picked.values()].slice(0, 12).join(", ")}
            {picked.size > 12 &&
              ` ${t("employees.logins.and_more", { count: picked.size - 12 })}`}
          </p>
          <p className="text-sm">{t("employees.logins.how")}</p>
        </FormDialog>
      )}
      {logins?.step === "done" && (
        <FormDialog
          title={t("employees.logins.title")}
          description={logins.message}
          onClose={() => setLogins(null)}
          onSubmit={(e) => {
            e.preventDefault()
            setLogins(null)
          }}
          isSubmitting={false}
          submitLabel={t("employees.logins.close")}
        >
          {logins.skipped.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">
                {t("employees.logins.skipped", {
                  count: logins.skipped.length,
                })}
              </p>
              <ul className="space-y-1 text-sm">
                {logins.skipped.map((s) => (
                  <li key={s.employee.uniqueId}>
                    <span className="font-medium">{s.employee.fullName}</span>{" "}
                    <span className="text-muted-foreground">{s.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </FormDialog>
      )}
    </div>
  )
}

export default EmployeesPage
