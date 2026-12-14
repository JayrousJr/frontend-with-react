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
import {
  CONTRACT_STATUSES,
  type ContractFlags,
  type ContractSummary,
} from "@/services/contracts"
import { EMPLOYMENT_TYPES } from "@/services/employees"
import { employeePath, useValueOptions } from "../employees/utils"
import { CONTRACT_VIEWS, EXPIRING_WINDOW, type ContractsData } from "./loader"
import {
  ContractNumber,
  ContractStatusBadge,
  EndDate,
  Pay,
  PayGrade,
} from "./shared"
import { contractPath } from "./utils"

type Row = ContractSummary & ContractFlags

const ContractsPage = () => {
  const { t } = useTranslation()
  const { view, contracts } = useLoaderData() as ContractsData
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

  const columns: ColumnDef<Row>[] = [
    {
      id: "number",
      header: t("contracts.fields.contractNumber"),
      cell: ({ row }) => (
        <ContractNumber
          number={row.original.contractNumber}
          version={row.original.version}
        />
      ),
    },
    {
      id: "employee",
      header: t("contracts.fields.employee"),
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
      header: t("contracts.fields.position"),
      cell: ({ row }) => (
        <div>
          <div>{row.original.position.name}</div>
          <div className="text-xs text-muted-foreground">
            {refLabel(row.original.orgUnit)}
          </div>
        </div>
      ),
    },
    {
      id: "type",
      header: t("contracts.fields.contractType"),
      cell: ({ row }) => t(`employees.values.${row.original.contractType}`),
    },
    {
      id: "start",
      header: t("contracts.fields.startDate"),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatCalendarDate(row.original.startDate)}
        </span>
      ),
    },
    {
      id: "end",
      header: t("contracts.fields.endDate"),
      cell: ({ row }) => (
        <EndDate
          endDate={row.original.endDate}
          daysToExpiry={row.original.daysToExpiry}
        />
      ),
    },
    {
      id: "pay",
      header: () => (
        <div className="text-right">{t("contracts.fields.basicSalary")}</div>
      ),
      cell: ({ row }) => (
        <div className="text-right">
          <Pay
            amount={row.original.basicSalary}
            currency={row.original.currency}
            frequency={row.original.payFrequency}
          />
          {row.original.salaryGrade && (
            <div className="text-xs text-muted-foreground">
              <PayGrade
                grade={row.original.salaryGrade}
                step={row.original.salaryStep}
              />
            </div>
          )}
        </div>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => <ContractStatusBadge status={row.original.status} />,
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("contracts.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("contracts.subtitle")}
        </p>
      </div>

      <Tabs
        value={view}
        onValueChange={(next) =>
          setParams({ view: next === "all" ? "" : next, page: "" })
        }
      >
        <TabsList variant="line">
          {CONTRACT_VIEWS.map((v) => (
            <TabsTrigger key={v} value={v}>
              {t(`contracts.views.${v}`, { days: EXPIRING_WINDOW })}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <DataTable
        columns={columns}
        data={contracts.data}
        total={contracts.total}
        page={contracts.page}
        pageSize={contracts.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
        searchPlaceholder={t("contracts.search")}
        searchValue={params.get("q") ?? ""}
        onSearch={(value) => setParams({ q: value, page: "" })}
        filters={[
          {
            key: "status",
            label: t("rbac.status"),
            options: CONTRACT_STATUSES.map((value) => ({
              value,
              label: t(`contracts.statuses.${value}`),
            })),
          },
          {
            key: "type",
            label: t("contracts.fields.contractType"),
            options: valueOptions(EMPLOYMENT_TYPES),
          },
          {
            key: "history",
            label: t("contracts.history_filter"),
            options: [{ value: "1", label: t("contracts.include_history") }],
          },
        ]}
        activeFilters={{
          status: params.get("status") ?? "",
          type: params.get("type") ?? "",
          history: params.get("history") ?? "",
        }}
        onFilterChange={(key, value) => setParams({ [key]: value, page: "" })}
        onClearFilters={() =>
          setParams({ q: "", status: "", type: "", history: "", page: "" })
        }
        onRowClick={(row) => navigate(contractPath(row.uniqueId))}
      />
    </div>
  )
}

export default ContractsPage
