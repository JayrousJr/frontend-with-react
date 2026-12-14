import {
  Link,
  useLoaderData,
  useNavigate,
  useNavigation,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"

import { FileUpIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { DataTable } from "@/components/ui/data-table"
import { Input } from "@/components/ui/input"
import type { LeaveBalanceRow } from "@/services/leave"
import { useAuth } from "@/context/auth-context"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { employeePath } from "../employees/utils"
import { importPath } from "../imports/utils"
import type { LeaveBalancesData } from "./loader"
import { days } from "./utils"

/** One leave type's balance for everyone in service on a day. */
const LeaveBalancesPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const canImport = hasPermission(user, PERMISSIONS.LEAVE.MANAGE)
  const { types, typeUniqueId, asOf, rows } =
    useLoaderData() as LeaveBalancesData
  const navigation = useNavigation()
  const navigate = useNavigate()
  const [params, setSearchParams] = useSearchParams()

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

  const num = (key: keyof LeaveBalanceRow["balance"], label: string) => ({
    id: key,
    header: () => <div className="text-right">{label}</div>,
    cell: ({ row }: { row: { original: LeaveBalanceRow } }) => (
      <div className="text-right tabular-nums">
        {days(row.original.balance[key] as string)}
      </div>
    ),
  })

  const columns: ColumnDef<LeaveBalanceRow>[] = [
    {
      id: "employee",
      header: t("leave.fields.employee"),
      cell: ({ row }) => (
        <div>
          <div className="font-medium">{row.original.employee.fullName}</div>
          <div className="text-xs text-muted-foreground">
            {[row.original.employee.employeeNumber, row.original.unitName]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </div>
      ),
    },
    num("entitlement", t("leave.balance.entitlement")),
    num("carried", t("leave.balance.carried")),
    num("accrued", t("leave.balance.accrued")),
    num("adjusted", t("leave.balance.adjusted")),
    num("taken", t("leave.balance.taken")),
    num("pending", t("leave.balance.pending")),
    {
      id: "available",
      header: () => (
        <div className="text-right">{t("leave.balance.available")}</div>
      ),
      cell: ({ row }) => (
        <div className="text-right font-medium tabular-nums">
          {row.original.balance.tracked
            ? days(row.original.balance.available)
            : t("leave.balance.untracked")}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("leave.balances.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("leave.balances.subtitle")}
          </p>
        </div>
        {canImport && (
          <Button variant="outline" asChild>
            <Link to={importPath("LEAVE_BALANCES")}>
              <FileUpIcon />
              {t("leave.balances_import")}
            </Link>
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <ComboboxSelect
          className="w-56"
          aria-label={t("leave.fields.type")}
          options={types.map((x) => ({ value: x.uniqueId, label: x.name }))}
          value={typeUniqueId}
          onValueChange={(v) => setParams({ type: v, page: "" })}
        />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          {t("leave.balances.as_of")}
          <Input
            type="date"
            className="w-44"
            value={asOf}
            onChange={(e) => setParams({ asOf: e.target.value, page: "" })}
          />
        </label>
      </div>

      {rows && (
        <DataTable
          columns={columns}
          data={rows.data}
          total={rows.total}
          page={rows.page}
          pageSize={rows.limit}
          isLoading={navigation.state === "loading"}
          onPageChange={(page) => setParams({ page: String(page) })}
          onPageSizeChange={(size) => setParams({ limit: String(size) })}
          searchPlaceholder={t("leave.balances.search")}
          searchValue={params.get("q") ?? ""}
          onSearch={(value) => setParams({ q: value, page: "" })}
          onRowClick={(row) =>
            navigate(`${employeePath(row.employee.uniqueId)}?tab=leave`)
          }
        />
      )}
    </div>
  )
}

export default LeaveBalancesPage
