import { useState } from "react"
import {
  useLoaderData,
  useNavigate,
  useNavigation,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { FormDialog } from "@/components/form/form-kit"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { DataTable } from "@/components/ui/data-table"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { useAuth } from "@/context/auth-context"
import { formatCalendarDate, todayIso } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { ROSTER_STATUSES, createRoster, type Roster } from "@/services/shifts"
import type { RostersData } from "./loader"
import { RosterStatusBadge } from "./shared"
import { rosterPath, rosterTitle } from "./utils"

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** The Monday after today. */
function nextMonday() {
  const today = todayIso()
  const day = new Date(`${today}T00:00:00Z`).getUTCDay()
  return addDays(today, (8 - day) % 7 || 7)
}

function NewRosterDialog({
  units,
  onClose,
  onSaved,
}: {
  units: { value: string; label: string }[]
  onClose: () => void
  onSaved: (uniqueId: string) => void
}) {
  const { t } = useTranslation()
  const [unit, setUnit] = useState("")
  const [title, setTitle] = useState("")
  const [start, setStart] = useState(nextMonday)
  const [end, setEnd] = useState(() => addDays(nextMonday(), 13))
  const [subUnits, setSubUnits] = useState(true)
  const [busy, setBusy] = useState(false)
  return (
    <FormDialog
      title={t("shifts.rosters.new")}
      description={t("shifts.rosters.new_help")}
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t("shifts.rosters.create")}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!unit) {
          toast.error(t("shifts.rosters.unit_required"))
          return
        }
        setBusy(true)
        try {
          const { message, uniqueId } = await createRoster({
            orgUnitUniqueId: unit,
            title: title.trim() || undefined,
            startDate: start,
            endDate: end,
            includeSubUnits: subUnits,
          })
          toast.success(message)
          onSaved(uniqueId)
        } catch (err) {
          toast.error(err instanceof Error ? err.message : t("general_error"))
        } finally {
          setBusy(false)
        }
      }}
    >
      <Field>
        <FieldLabel htmlFor="roster-unit">
          {t("shifts.rosters.unit")}
        </FieldLabel>
        <ComboboxSelect
          id="roster-unit"
          className="w-full"
          options={units}
          value={unit}
          placeholder={t("shifts.rosters.unit_placeholder")}
          onValueChange={setUnit}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="roster-title">
          {t("shifts.rosters.title_label")}
        </FieldLabel>
        <Input
          id="roster-title"
          value={title}
          maxLength={120}
          placeholder={t("shifts.rosters.default_title", {
            unit: units.find((u) => u.value === unit)?.label ?? "…",
          })}
          onChange={(e) => setTitle(e.target.value)}
        />
        <FieldDescription>{t("shifts.rosters.title_help")}</FieldDescription>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="roster-start">
            {t("shifts.rosters.start")}
          </FieldLabel>
          <Input
            id="roster-start"
            type="date"
            value={start}
            onChange={(e) => {
              setStart(e.target.value)
              if (end < e.target.value) setEnd(addDays(e.target.value, 13))
            }}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="roster-end">
            {t("shifts.rosters.end")}
          </FieldLabel>
          <Input
            id="roster-end"
            type="date"
            value={end}
            min={start}
            max={addDays(start, 61)}
            onChange={(e) => setEnd(e.target.value)}
          />
        </Field>
      </div>
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor="roster-sub-units">
            {t("shifts.rosters.sub_units")}
          </FieldLabel>
          <FieldDescription>
            {t("shifts.rosters.sub_units_help")}
          </FieldDescription>
        </FieldContent>
        <Switch
          id="roster-sub-units"
          checked={subUnits}
          onCheckedChange={setSubUnits}
        />
      </Field>
    </FormDialog>
  )
}

const RostersPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { rosters, units } = useLoaderData() as RostersData
  const navigation = useNavigation()
  const navigate = useNavigate()
  const [params, setSearchParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const canManage = hasPermission(user, PERMISSIONS.SHIFTS.MANAGE)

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

  const columns: ColumnDef<Roster>[] = [
    {
      id: "unit",
      header: t("shifts.rosters.unit"),
      cell: ({ row }) => (
        <div>
          <div className="font-medium">{rosterTitle(row.original, t)}</div>
          {row.original.title && (
            <div className="text-xs text-muted-foreground">
              {row.original.orgUnit.name}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "period",
      header: t("shifts.rosters.period"),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatCalendarDate(row.original.startDate)} –{" "}
          {formatCalendarDate(row.original.endDate)}
        </span>
      ),
    },
    {
      id: "staff",
      header: () => (
        <div className="text-right">{t("shifts.rosters.staff")}</div>
      ),
      cell: ({ row }) => (
        <div className="text-right tabular-nums">
          {row.original.memberCount}
        </div>
      ),
    },
    {
      id: "shifts",
      header: () => (
        <div className="text-right">{t("shifts.rosters.shifts")}</div>
      ),
      cell: ({ row }) => (
        <div className="text-right tabular-nums">{row.original.shiftCount}</div>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => (
        <span className="flex flex-wrap items-center gap-2">
          <RosterStatusBadge status={row.original.status} />
          {row.original.pendingSwaps > 0 && (
            <Badge variant="outline">
              {t("shifts.rosters.pending_swaps", {
                count: row.original.pendingSwaps,
              })}
            </Badge>
          )}
        </span>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("shifts.rosters.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("shifts.rosters.subtitle")}
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setAdding(true)}>
            <PlusIcon />
            {t("shifts.rosters.new")}
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={rosters.data}
        total={rosters.total}
        page={rosters.page}
        pageSize={rosters.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
        searchPlaceholder={t("shifts.rosters.search")}
        searchValue={params.get("q") ?? ""}
        onSearch={(value) => setParams({ q: value, page: "" })}
        filters={[
          {
            key: "status",
            label: t("rbac.status"),
            options: ROSTER_STATUSES.map((value) => ({
              value,
              label: t(`shifts.roster_statuses.${value}`),
            })),
          },
          { key: "unit", label: t("shifts.rosters.unit"), options: units },
        ]}
        activeFilters={{
          status: params.get("status") ?? "",
          unit: params.get("unit") ?? "",
        }}
        onFilterChange={(key, value) => setParams({ [key]: value, page: "" })}
        onClearFilters={() =>
          setParams({ q: "", status: "", unit: "", page: "" })
        }
        onRowClick={(row) => navigate(rosterPath(row.uniqueId))}
      />

      {adding && (
        <NewRosterDialog
          units={units}
          onClose={() => setAdding(false)}
          onSaved={(uniqueId) => navigate(rosterPath(uniqueId))}
        />
      )}
    </div>
  )
}

export default RostersPage
