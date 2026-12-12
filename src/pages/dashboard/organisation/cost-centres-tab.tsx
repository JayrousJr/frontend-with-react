import { useNavigation, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { HistoryIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"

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
import {
  deleteCostCentre,
  type CostCentre,
  type Paginated,
} from "@/services/organisation"
import type { OrganisationActions } from "./organisation"

export function CostCentresTab({
  costCentres,
  actions,
}: {
  costCentres: Paginated<CostCentre>
  actions: OrganisationActions
}) {
  const { t } = useTranslation()
  const navigation = useNavigation()
  const [params] = useSearchParams()

  const columns: ColumnDef<CostCentre>[] = [
    {
      accessorKey: "code",
      header: t("organisation.fields.code"),
      cell: ({ row }) => (
        <span className="font-medium">{row.original.code}</span>
      ),
    },
    {
      id: "name",
      header: t("organisation.fields.name"),
      cell: ({ row }) => (
        <div>
          <div>{row.original.name}</div>
          {row.original.description && (
            <div className="text-xs text-muted-foreground">
              {row.original.description}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "usage",
      header: () => (
        <div className="text-right">
          {t("organisation.cost_centre.used_by")}
        </div>
      ),
      cell: ({ row }) => (
        <div className="text-right tabular-nums">{row.original.usageCount}</div>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => (
        <Badge variant={row.original.isActive ? "default" : "outline"}>
          {row.original.isActive ? t("rbac.active") : t("rbac.inactive")}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">{t("rbac.actions")}</div>,
      cell: ({ row }) => {
        const cc = row.original
        return (
          <div className="text-right whitespace-nowrap">
            {actions.canAudit && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("organisation.history.title")}
                onClick={() =>
                  actions.showHistory("CostCentre", cc.uniqueId, cc.name)
                }
              >
                <HistoryIcon className="size-4" />
              </Button>
            )}
            {actions.canManage && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("organisation.cost_centre.edit")}
                  onClick={() => actions.editCostCentre(cc)}
                >
                  <PencilIcon className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  aria-label={t("rbac.delete")}
                  onClick={() =>
                    actions.confirmDelete(
                      t("organisation.cost_centre.delete_title", {
                        name: cc.name,
                      }),
                      t("organisation.cost_centre.delete_text"),
                      () => deleteCostCentre(cc.uniqueId)
                    )
                  }
                >
                  <Trash2Icon className="size-4" />
                </Button>
              </>
            )}
          </div>
        )
      },
    },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("organisation.tabs.cost_centres")}</CardTitle>
        <CardDescription>{t("organisation.cost_centre.text")}</CardDescription>
        {actions.canManage && (
          <CardAction>
            <Button onClick={actions.addCostCentre}>
              <PlusIcon />
              {t("organisation.cost_centre.add")}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          data={costCentres.data}
          total={costCentres.total}
          page={costCentres.page}
          pageSize={costCentres.limit}
          isLoading={navigation.state === "loading"}
          onPageChange={(page) => actions.setParams({ page: String(page) })}
          onPageSizeChange={(size) =>
            actions.setParams({ limit: String(size) })
          }
          searchPlaceholder={t("organisation.cost_centre.search")}
          searchValue={params.get("q") ?? ""}
          onSearch={(value) => actions.setParams({ q: value, page: "" })}
          filters={[
            {
              key: "active",
              label: t("rbac.status"),
              options: [
                { label: t("rbac.active"), value: "yes" },
                { label: t("rbac.inactive"), value: "no" },
              ],
            },
          ]}
          activeFilters={{ active: params.get("active") ?? "" }}
          onFilterChange={(key, value) =>
            actions.setParams({ [key]: value, page: "" })
          }
          onClearFilters={() =>
            actions.setParams({ q: "", active: "", page: "" })
          }
        />
      </CardContent>
    </Card>
  )
}
