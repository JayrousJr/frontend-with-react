import { useState } from "react"
import {
  useLoaderData,
  useNavigate,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { LibraryIcon, PlusIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { useAuth } from "@/context/auth-context"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { COMPONENT_KINDS, type PayComponent } from "@/services/payroll"
import { ActiveBadge } from "../organisation/reference-tabs"
import { PayComponentDialog, TemplatesDialog } from "./dialogs"
import type { PayComponentsData } from "./loader"
import { KindBadge } from "./shared"
import { payComponentPath, useAppliesTo, useRateSummary } from "./utils"

const PayComponentsPage = () => {
  const { t } = useTranslation()
  const { components } = useLoaderData() as PayComponentsData
  const navigation = useNavigation()
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const [params, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const canManage = hasPermission(user, PERMISSIONS.PAYROLL.MANAGE)
  const [dialog, setDialog] = useState<"add" | "templates" | null>(null)
  const appliesTo = useAppliesTo()
  const rateSummary = useRateSummary()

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

  const columns: ColumnDef<PayComponent>[] = [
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
          <div className="font-medium">{row.original.name}</div>
          {row.original.authority && (
            <div className="text-xs text-muted-foreground">
              {row.original.authority}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "kind",
      header: t("payroll.fields.kind"),
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          <KindBadge kind={row.original.kind} />
          {row.original.isStatutory && (
            <Badge variant="outline">{t("payroll.statutory")}</Badge>
          )}
        </div>
      ),
    },
    {
      id: "applies",
      header: t("payroll.fields.eligibility"),
      cell: ({ row }) =>
        row.original.isStatutory ? (
          appliesTo(row.original)
        ) : (
          <span className="text-muted-foreground">
            {t(
              row.original.kind === "DEDUCTION"
                ? "payroll.components.per_employee_deduction"
                : "payroll.components.per_employee"
            )}
          </span>
        ),
    },
    {
      id: "rate",
      header: t("payroll.fields.rate_today"),
      cell: ({ row }) =>
        row.original.isStatutory ? (
          <span
            className={
              row.original.rateOn ? "text-sm" : "text-sm text-amber-600"
            }
          >
            {rateSummary(row.original.rateOn)}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">
            {[
              row.original.taxable && t("payroll.flags.taxable"),
              row.original.pensionable && t("payroll.flags.pensionable"),
            ]
              .filter(Boolean)
              .join(", ") || "—"}
          </span>
        ),
    },
    {
      id: "usage",
      header: () => (
        <div className="text-right">{t("payroll.fields.employees")}</div>
      ),
      cell: ({ row }) => (
        <div className="text-right tabular-nums">
          {row.original.itemCount + row.original.allowanceCount}
        </div>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => <ActiveBadge active={row.original.isActive} />,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("payroll.components.title")}
          </h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {t("payroll.components.subtitle")}
          </p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setDialog("templates")}>
              <LibraryIcon />
              {t("payroll.templates.open")}
            </Button>
            <Button onClick={() => setDialog("add")}>
              <PlusIcon />
              {t("payroll.components.add")}
            </Button>
          </div>
        )}
      </div>

      <DataTable
        columns={columns}
        data={components.data}
        total={components.total}
        page={components.page}
        pageSize={components.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
        searchPlaceholder={t("payroll.components.search")}
        searchValue={params.get("q") ?? ""}
        onSearch={(value) => setParams({ q: value, page: "" })}
        filters={[
          {
            key: "kind",
            label: t("payroll.fields.kind"),
            options: COMPONENT_KINDS.map((value) => ({
              value,
              label: t(`payroll.kinds.${value}`),
            })),
          },
          {
            key: "statutory",
            label: t("payroll.statutory"),
            options: [
              { value: "yes", label: t("payroll.statutory") },
              { value: "no", label: t("payroll.not_statutory") },
            ],
          },
          {
            key: "active",
            label: t("rbac.status"),
            options: [
              { label: t("rbac.active"), value: "yes" },
              { label: t("rbac.inactive"), value: "no" },
            ],
          },
        ]}
        activeFilters={{
          kind: params.get("kind") ?? "",
          statutory: params.get("statutory") ?? "",
          active: params.get("active") ?? "",
        }}
        onFilterChange={(key, value) => setParams({ [key]: value, page: "" })}
        onClearFilters={() =>
          setParams({ q: "", kind: "", statutory: "", active: "", page: "" })
        }
        onRowClick={(row) => navigate(payComponentPath(row.uniqueId))}
      />

      {dialog === "add" && (
        <PayComponentDialog
          onClose={() => setDialog(null)}
          onSaved={() => revalidator.revalidate()}
        />
      )}
      {dialog === "templates" && (
        <TemplatesDialog
          onClose={() => setDialog(null)}
          onSaved={() => revalidator.revalidate()}
        />
      )}
    </div>
  )
}

export default PayComponentsPage
