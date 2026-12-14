import { useState } from "react"
import {
  useLoaderData,
  useNavigate,
  useNavigation,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { AlertTriangleIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { MonthPicker } from "@/components/form/month-picker"
import { FormDialog } from "@/components/form/form-kit"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/context/auth-context"
import { formatDate } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { PERIOD_PATTERN, currentPeriod } from "@/services/payroll"
import { PAY_RUN_STATUSES, createPayRun, type PayRun } from "@/services/payruns"
import type { PayRunsData } from "./loader"
import { PayRunStatusBadge } from "./shared"
import { amount, payRunPath, usePeriodLabel } from "./utils"

const PayRunsPage = () => {
  const { t } = useTranslation()
  const { runs } = useLoaderData() as PayRunsData
  const navigation = useNavigation()
  const navigate = useNavigate()
  const [params, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const canManage = hasPermission(user, PERMISSIONS.PAYROLL.MANAGE)
  const [creating, setCreating] = useState(false)
  const periodLabel = usePeriodLabel()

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

  const thisYear = new Date().getFullYear()
  const years = Array.from({ length: 6 }, (_, i) => String(thisYear + 1 - i))

  const columns: ColumnDef<PayRun>[] = [
    {
      id: "period",
      header: t("payroll.runs.fields.period"),
      cell: ({ row }) => (
        <div>
          <div className="font-medium">{periodLabel(row.original.period)}</div>
          <div className="text-xs text-muted-foreground">
            {row.original.runNumber}
          </div>
        </div>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-1">
          <PayRunStatusBadge status={row.original.status} />
          {row.original.status === "UNDER_REVIEW" && (
            <span className="text-xs text-muted-foreground">
              {t("payroll.runs.approvals_of", {
                count: row.original.approvalCount,
                of: row.original.approvalsRequired,
              })}
            </span>
          )}
        </div>
      ),
    },
    {
      accessorKey: "headcount",
      header: () => (
        <div className="text-right">{t("payroll.register.employees")}</div>
      ),
      cell: ({ row }) => (
        <div className="text-right tabular-nums">{row.original.headcount}</div>
      ),
    },
    ...(["gross", "net", "employerCost"] as const).map(
      (key): ColumnDef<PayRun> => ({
        id: key,
        header: () => (
          <div className="text-right">
            {t(
              `payroll.register.totals.${key === "employerCost" ? "cost" : key}`
            )}
          </div>
        ),
        cell: ({ row }) => (
          <div
            className={`text-right tabular-nums${key === "net" ? "font-medium" : ""}`}
          >
            {amount(row.original[key])}
          </div>
        ),
      })
    ),
    {
      id: "flags",
      header: "",
      cell: ({ row }) =>
        row.original.flaggedCount > 0 ? (
          <Badge variant="outline" className="gap-1 text-amber-600">
            <AlertTriangleIcon className="size-3" />
            {row.original.flaggedCount}
          </Badge>
        ) : null,
    },
    {
      id: "updated",
      header: t("payroll.runs.fields.last_step"),
      cell: ({ row }) => {
        const r = row.original
        const at =
          r.paidAt ??
          r.reversedAt ??
          r.cancelledAt ??
          r.postedAt ??
          r.approvedAt ??
          r.submittedAt ??
          r.calculatedAt
        return (
          <span className="text-sm text-muted-foreground">
            {formatDate(at)}
          </span>
        )
      },
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("payroll.runs.title")}
          </h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {t("payroll.runs.subtitle")}
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setCreating(true)}>
            <PlusIcon />
            {t("payroll.runs.new")}
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={runs.data}
        total={runs.total}
        page={runs.page}
        pageSize={runs.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
        onRowClick={(run) => navigate(payRunPath(run.uniqueId))}
        filters={[
          {
            key: "status",
            label: t("rbac.status"),
            options: PAY_RUN_STATUSES.map((value) => ({
              value,
              label: t(`payroll.runs.statuses.${value}`),
            })),
          },
          {
            key: "year",
            label: t("payroll.runs.fields.year"),
            options: years.map((value) => ({ value, label: value })),
          },
        ]}
        activeFilters={{
          status: params.get("status") ?? "",
          year: params.get("year") ?? "",
        }}
        onFilterChange={(key, value) => setParams({ [key]: value, page: "" })}
        onClearFilters={() => setParams({ status: "", year: "", page: "" })}
      />

      {creating && <NewRunDialog onClose={() => setCreating(false)} />}
    </div>
  )
}

function NewRunDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [period, setPeriod] = useState(currentPeriod())
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!PERIOD_PATTERN.test(period)) {
      toast.error(t("payroll.runs.pick_month"))
      return
    }
    setBusy(true)
    try {
      const result = await createPayRun(period, note.trim() || null)
      toast.success(result.message)
      onClose()
      navigate(payRunPath(result.data.uniqueId))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormDialog
      title={t("payroll.runs.new")}
      description={t("payroll.runs.new_text")}
      onClose={onClose}
      onSubmit={submit}
      isSubmitting={busy}
      submitLabel={t("payroll.runs.calculate")}
    >
      <Field>
        <FieldLabel htmlFor="run-period">
          {t("payroll.runs.fields.period")}
        </FieldLabel>
        <MonthPicker id="run-period" value={period} onChange={setPeriod} />
        <FieldDescription>{t("payroll.runs.period_help")}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="run-note">{t("contracts.steps.note")}</FieldLabel>
        <Textarea
          id="run-note"
          value={note}
          rows={2}
          maxLength={1000}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

export default PayRunsPage
