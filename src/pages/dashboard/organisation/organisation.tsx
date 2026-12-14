import { useState } from "react"
import { useLoaderData, useRevalidator, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/context/auth-context"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import {
  closeOrgUnit,
  closePosition,
  fetchAuditLogs,
  fetchOrgUnits,
  fetchOrganisationOptions,
  type AuditLog,
  type CostCentre,
  type NamedRef,
  type OrgUnit,
  type OrgUnitType,
  type OrganisationOptions,
  type Position,
} from "@/services/organisation"
import { CostCentresTab } from "./cost-centres-tab"
import { ConfirmDialog } from "@/components/form/form-kit"
import { HistorySheet } from "@/components/history-sheet"
import {
  CloseDialog,
  CostCentreDialog,
  LevelDialog,
  PositionDialog,
  UnitDialog,
} from "./dialogs"
import { CalendarTab, HolidayDialog } from "./calendar-tab"
import { LevelsTab } from "./levels-tab"
import {
  CadresTab,
  DocumentTypesTab,
  ReferenceDialog,
  WorkLocationsTab,
} from "./reference-tabs"
import type { PublicHoliday } from "@/services/records"
import type { OrganisationData, Tab } from "./loader"
import { PositionsTab } from "./positions-tab"
import { SalaryScaleDialog, SalaryScalesTab } from "./salary-scales-tab"
import type { SalaryScale } from "@/services/salary-scales"
import { StructureTab } from "./structure-tab"

type DialogState =
  | {
      kind: "unit"
      unit?: OrgUnit
      parent?: NamedRef | null
      options: OrganisationOptions
    }
  | {
      kind: "position"
      position?: Position
      unit?: NamedRef | null
      options: OrganisationOptions
    }
  | { kind: "costCentre"; costCentre?: CostCentre }
  | { kind: "level"; level?: OrgUnitType }
  | { kind: "closeUnit"; unit: OrgUnit }
  | { kind: "closePosition"; position: Position }
  | {
      kind: "delete"
      title: string
      description: string
      run: () => Promise<string>
    }
  | { kind: "history"; title: string; logs: AuditLog[] }
  | { kind: "reference"; form: ReferenceForm }
  | { kind: "holiday"; holiday?: PublicHoliday }
  | { kind: "salaryScale"; scale?: SalaryScale }

/** What the reference-list dialog needs: see ReferenceDialog. */
export type ReferenceForm = Omit<
  React.ComponentProps<typeof ReferenceDialog>,
  "onClose" | "onSaved"
>

/** What the tabs can ask the page to do. */
export type OrganisationActions = {
  canManage: boolean
  canAudit: boolean
  addUnit: (parent?: NamedRef | null) => void
  editUnit: (unit: OrgUnit) => void
  closeUnit: (unit: OrgUnit) => void
  addPosition: (unit?: NamedRef | null) => void
  editPosition: (position: Position) => void
  closePosition: (position: Position) => void
  addCostCentre: () => void
  editCostCentre: (costCentre: CostCentre) => void
  addLevel: () => void
  editLevel: (level: OrgUnitType) => void
  confirmDelete: (
    title: string,
    description: string,
    run: () => Promise<string>
  ) => void
  /** Runs a change that needs no form, such as reopening */
  run: (change: () => Promise<string>) => Promise<void>
  showHistory: (entity: string, uniqueId: string, title: string) => void
  /** Opens the add or edit form of a reference list */
  openReference: (form: ReferenceForm) => void
  /** Patches the URL's search params; empty values are removed */
  setParams: (patch: Record<string, string>) => void
}

const OrganisationPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const data = useLoaderData() as OrganisationData
  const revalidator = useRevalidator()
  const [searchParams, setSearchParams] = useSearchParams()
  const [dialog, setDialog] = useState<DialogState | null>(null)
  /** Children of the units expanded in the tree, by parent */
  const [expanded, setExpanded] = useState<Record<string, OrgUnit[]>>({})
  const showClosed = searchParams.has("closed")

  const canManage = hasPermission(user, PERMISSIONS.ORGANISATION.MANAGE)
  const canAudit = hasPermission(user, PERMISSIONS.AUDIT.READ)
  const canReadEmployees = hasPermission(user, PERMISSIONS.EMPLOYEES.READ)
  const canManageEmployees = hasPermission(user, PERMISSIONS.EMPLOYEES.MANAGE)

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

  async function loadChildren(parentId: string, includeClosed: boolean) {
    const children = await fetchOrgUnits({
      parentUniqueId: parentId,
      status: includeClosed ? "ALL" : "OPEN",
    })
    return children.data
  }

  async function toggleUnit(unitId: string) {
    if (expanded[unitId]) {
      setExpanded((prev) => {
        const next = { ...prev }
        delete next[unitId]
        return next
      })
      return
    }
    try {
      const children = await loadChildren(unitId, showClosed)
      setExpanded((prev) => ({ ...prev, [unitId]: children }))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }

  /** After a change: reload the page data and every open branch of the tree. */
  async function refresh(includeClosed = showClosed) {
    revalidator.revalidate()
    const ids = Object.keys(expanded)
    const branches = await Promise.all(
      ids.map((id) => loadChildren(id, includeClosed).catch(() => null))
    )
    const next: Record<string, OrgUnit[]> = {}
    ids.forEach((id, i) => {
      const children = branches[i]
      if (children) next[id] = children
    })
    setExpanded(next)
  }

  async function withOptions(open: (options: OrganisationOptions) => void) {
    try {
      open(await fetchOrganisationOptions())
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }

  const actions: OrganisationActions = {
    canManage,
    canAudit,
    addUnit: (parent) =>
      withOptions((options) => setDialog({ kind: "unit", parent, options })),
    editUnit: (unit) =>
      withOptions((options) => setDialog({ kind: "unit", unit, options })),
    closeUnit: (unit) => setDialog({ kind: "closeUnit", unit }),
    addPosition: (unit) =>
      withOptions((options) => setDialog({ kind: "position", unit, options })),
    editPosition: (position) =>
      withOptions((options) =>
        setDialog({ kind: "position", position, options })
      ),
    closePosition: (position) => setDialog({ kind: "closePosition", position }),
    addCostCentre: () => setDialog({ kind: "costCentre" }),
    editCostCentre: (costCentre) =>
      setDialog({ kind: "costCentre", costCentre }),
    addLevel: () => setDialog({ kind: "level" }),
    editLevel: (level) => setDialog({ kind: "level", level }),
    confirmDelete: (title, description, run) =>
      setDialog({ kind: "delete", title, description, run }),
    run: async (change) => {
      try {
        toast.success(await change())
        await refresh()
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t("general_error"))
      }
    },
    showHistory: async (entity, uniqueId, title) => {
      try {
        const logs = await fetchAuditLogs(entity, uniqueId)
        setDialog({ kind: "history", title, logs })
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t("general_error"))
      }
    },
    openReference: (form) => setDialog({ kind: "reference", form }),
    setParams,
  }

  const close = () => setDialog(null)
  const nextLevel = Math.max(0, ...data.types.map((type) => type.level)) + 1

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("organisation.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("organisation.subtitle")}
        </p>
      </div>

      <Tabs
        value={data.tab}
        onValueChange={(value) =>
          setSearchParams({ tab: value as Tab }, { replace: true })
        }
      >
        <TabsList variant="line">
          <TabsTrigger value="structure">
            {t("organisation.tabs.structure")}
          </TabsTrigger>
          <TabsTrigger value="positions">
            {t("organisation.tabs.positions")}
          </TabsTrigger>
          <TabsTrigger value="cost-centres">
            {t("organisation.tabs.cost_centres")}
          </TabsTrigger>
          <TabsTrigger value="work-locations">
            {t("organisation.tabs.work_locations")}
          </TabsTrigger>
          <TabsTrigger value="cadres">
            {t("organisation.tabs.cadres")}
          </TabsTrigger>
          <TabsTrigger value="salary-scales">
            {t("organisation.tabs.salary_scales")}
          </TabsTrigger>
          <TabsTrigger value="calendar">
            {t("organisation.tabs.calendar")}
          </TabsTrigger>
          {canReadEmployees && (
            <TabsTrigger value="document-types">
              {t("organisation.tabs.document_types")}
            </TabsTrigger>
          )}
          <TabsTrigger value="levels">
            {t("organisation.tabs.levels")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="structure">
          <StructureTab
            data={data}
            actions={actions}
            expanded={expanded}
            onToggle={toggleUnit}
            showClosed={showClosed}
            onShowClosedChange={(value) => {
              setParams({ closed: value ? "1" : "" })
              void refresh(value)
            }}
          />
        </TabsContent>
        <TabsContent value="positions">
          {data.positions && (
            <PositionsTab positions={data.positions} actions={actions} />
          )}
        </TabsContent>
        <TabsContent value="cost-centres">
          {data.costCentres && (
            <CostCentresTab costCentres={data.costCentres} actions={actions} />
          )}
        </TabsContent>
        <TabsContent value="work-locations">
          {data.workLocations && (
            <WorkLocationsTab page={data.workLocations} actions={actions} />
          )}
        </TabsContent>
        <TabsContent value="cadres">
          {data.cadres && <CadresTab page={data.cadres} actions={actions} />}
        </TabsContent>
        <TabsContent value="salary-scales">
          {data.salaryScales && (
            <SalaryScalesTab
              page={data.salaryScales}
              actions={actions}
              onAdd={() => setDialog({ kind: "salaryScale" })}
              onEdit={(scale) => setDialog({ kind: "salaryScale", scale })}
            />
          )}
        </TabsContent>
        <TabsContent value="calendar">
          <CalendarTab
            year={data.year}
            holidays={data.holidays}
            actions={actions}
            onAdd={() => setDialog({ kind: "holiday" })}
            onEdit={(holiday) => setDialog({ kind: "holiday", holiday })}
          />
        </TabsContent>
        <TabsContent value="document-types">
          {data.documentTypes && (
            <DocumentTypesTab
              types={data.documentTypes}
              canManage={canManageEmployees}
              actions={actions}
            />
          )}
        </TabsContent>
        <TabsContent value="levels">
          <LevelsTab types={data.types} actions={actions} />
        </TabsContent>
      </Tabs>

      {dialog?.kind === "unit" && (
        <UnitDialog
          unit={dialog.unit}
          parent={dialog.parent}
          options={dialog.options}
          onClose={close}
          onSaved={() => refresh()}
        />
      )}
      {dialog?.kind === "position" && (
        <PositionDialog
          position={dialog.position}
          unit={dialog.unit}
          options={dialog.options}
          onClose={close}
          onSaved={() => refresh()}
        />
      )}
      {dialog?.kind === "costCentre" && (
        <CostCentreDialog
          costCentre={dialog.costCentre}
          onClose={close}
          onSaved={() => refresh()}
        />
      )}
      {dialog?.kind === "level" && (
        <LevelDialog
          level={dialog.level}
          nextLevel={nextLevel}
          onClose={close}
          onSaved={() => refresh()}
        />
      )}
      {dialog?.kind === "closeUnit" && (
        <CloseDialog
          title={t("organisation.unit.close_title", {
            name: dialog.unit.name,
          })}
          description={t("organisation.unit.close_text")}
          onClose={close}
          onConfirm={async (date) => {
            const message = await closeOrgUnit(dialog.unit.uniqueId, date)
            await refresh()
            return message
          }}
        />
      )}
      {dialog?.kind === "closePosition" && (
        <CloseDialog
          title={t("organisation.position.close_title", {
            name: dialog.position.title,
          })}
          description={t("organisation.position.close_text")}
          onClose={close}
          onConfirm={async (date) => {
            const message = await closePosition(dialog.position.uniqueId, date)
            await refresh()
            return message
          }}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          title={dialog.title}
          description={dialog.description}
          onClose={close}
          onConfirm={async () => {
            const message = await dialog.run()
            await refresh()
            return message
          }}
        />
      )}
      {dialog?.kind === "reference" && (
        <ReferenceDialog
          {...dialog.form}
          onClose={close}
          onSaved={() => refresh()}
        />
      )}
      {dialog?.kind === "holiday" && (
        <HolidayDialog
          holiday={dialog.holiday}
          year={data.year}
          onClose={close}
          onSaved={() => refresh()}
        />
      )}
      {dialog?.kind === "salaryScale" && (
        <SalaryScaleDialog
          scale={dialog.scale}
          onClose={close}
          onSaved={() => refresh()}
        />
      )}
      {dialog?.kind === "history" && (
        <HistorySheet title={dialog.title} logs={dialog.logs} onClose={close} />
      )}
    </div>
  )
}

export default OrganisationPage
