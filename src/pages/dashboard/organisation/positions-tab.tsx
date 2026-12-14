import { useNavigation, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { PlusIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DataTable } from "@/components/ui/data-table"
import type { Paginated, Position } from "@/services/organisation"
import { gradeLabel } from "@/services/salary-scales"
import type { OrganisationActions } from "./organisation"
import { PositionActions, StatusBadge } from "./structure-tab"

export function PositionsTab({
  positions,
  actions,
}: {
  positions: Paginated<Position>
  actions: OrganisationActions
}) {
  const { t } = useTranslation()
  const navigation = useNavigation()
  const [params] = useSearchParams()

  const columns: ColumnDef<Position>[] = [
    {
      id: "title",
      header: t("organisation.fields.title"),
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-2 font-medium">
          {row.original.title}
          {row.original.isUnitHead && (
            <Badge variant="outline">
              {t("organisation.position.unit_head")}
            </Badge>
          )}
        </div>
      ),
    },
    {
      id: "unit",
      header: t("organisation.fields.unit"),
      cell: ({ row }) => (
        <button
          type="button"
          className="hover:underline"
          onClick={() =>
            actions.setParams({
              tab: "structure",
              unit: row.original.orgUnit.uniqueId,
              q: "",
              page: "",
              status: "",
            })
          }
        >
          {row.original.orgUnit.name}
        </button>
      ),
    },
    {
      id: "reportsTo",
      header: t("organisation.fields.reports_to"),
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {row.original.reportsTo?.name ?? "—"}
        </span>
      ),
    },
    {
      id: "grade",
      header: t("organisation.fields.salary_grade"),
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {row.original.salaryGrade
            ? gradeLabel(row.original.salaryGrade)
            : "—"}
        </span>
      ),
    },
    {
      id: "filled",
      header: () => (
        <div className="text-right">{t("organisation.fields.filled")}</div>
      ),
      cell: ({ row }) => (
        <div className="text-right tabular-nums">
          {row.original.filledCount} / {row.original.approvedHeadcount}
        </div>
      ),
    },
    {
      id: "vacant",
      header: () => (
        <div className="text-right">{t("organisation.fields.vacant")}</div>
      ),
      cell: ({ row }) => (
        <div className="text-right tabular-nums">
          {Math.max(
            row.original.approvedHeadcount - row.original.filledCount,
            0
          )}
        </div>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => (
        <StatusBadge
          isOpen={row.original.isOpen}
          effectiveTo={row.original.effectiveTo}
        />
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">{t("rbac.actions")}</div>,
      cell: ({ row }) => (
        <div className="text-right whitespace-nowrap">
          <PositionActions position={row.original} actions={actions} />
        </div>
      ),
    },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("organisation.tabs.positions")}</CardTitle>
        <CardDescription>
          {t("organisation.position.total", { count: positions.total })}
        </CardDescription>
        {actions.canManage && (
          <CardAction>
            <Button onClick={() => actions.addPosition(null)}>
              <PlusIcon />
              {t("organisation.position.add")}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          data={positions.data}
          total={positions.total}
          page={positions.page}
          pageSize={positions.limit}
          isLoading={navigation.state === "loading"}
          onPageChange={(page) => actions.setParams({ page: String(page) })}
          onPageSizeChange={(size) =>
            actions.setParams({ limit: String(size) })
          }
          searchPlaceholder={t("organisation.position.search")}
          searchValue={params.get("q") ?? ""}
          onSearch={(value) => actions.setParams({ q: value, page: "" })}
          filters={[
            {
              key: "status",
              label: t("rbac.status"),
              options: [
                { label: t("organisation.open"), value: "OPEN" },
                { label: t("organisation.closed"), value: "CLOSED" },
                { label: t("organisation.all"), value: "ALL" },
              ],
            },
          ]}
          activeFilters={{ status: params.get("status") ?? "" }}
          onFilterChange={(key, value) =>
            actions.setParams({ [key]: value, page: "" })
          }
          onClearFilters={() =>
            actions.setParams({ q: "", status: "", page: "" })
          }
        />
      </CardContent>
    </Card>
  )
}
