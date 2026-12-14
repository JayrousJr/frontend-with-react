import { useTranslation } from "react-i18next"
import {
  Building2Icon,
  ChevronRightIcon,
  HistoryIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"

import { setUnitHead } from "@/services/approvals"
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
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DetailTable } from "@/components/detail-table"
import { formatCalendarDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import {
  deleteOrgUnit,
  deletePosition,
  reopenOrgUnit,
  reopenPosition,
  type OrgUnit,
  type Position,
} from "@/services/organisation"
import type { OrganisationData, SelectedUnit } from "./loader"
import type { OrganisationActions } from "./organisation"

export function StatusBadge({
  isOpen,
  effectiveTo,
}: {
  isOpen: boolean
  effectiveTo: string | null
}) {
  const { t } = useTranslation()
  if (!isOpen)
    return <Badge variant="outline">{t("organisation.closed")}</Badge>
  if (effectiveTo)
    return (
      <Badge variant="secondary">
        {t("organisation.closes_on", { date: formatCalendarDate(effectiveTo) })}
      </Badge>
    )
  return <Badge>{t("organisation.open")}</Badge>
}

function TreeNode({
  unit,
  depth,
  expanded,
  selectedId,
  onToggle,
  onSelect,
}: {
  unit: OrgUnit
  depth: number
  expanded: Record<string, OrgUnit[]>
  selectedId: string | null
  onToggle: (id: string) => void
  onSelect: (id: string) => void
}) {
  const children = expanded[unit.uniqueId]
  const isExpanded = children !== undefined
  return (
    <li>
      <div
        className={cn(
          "flex items-center gap-1 rounded-md pr-2 text-sm",
          selectedId === unit.uniqueId && "bg-muted"
        )}
        style={{ paddingLeft: depth * 16 }}
      >
        <button
          type="button"
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground",
            unit.childCount === 0 && "invisible"
          )}
          aria-label={unit.name}
          aria-expanded={isExpanded}
          onClick={() => onToggle(unit.uniqueId)}
        >
          <ChevronRightIcon
            className={cn(
              "size-4 transition-transform",
              isExpanded && "rotate-90"
            )}
          />
        </button>
        <button
          type="button"
          className={cn(
            "flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left",
            !unit.isOpen && "text-muted-foreground line-through"
          )}
          onClick={() => onSelect(unit.uniqueId)}
        >
          <span className="truncate">{unit.name}</span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {unit.type.name}
          </span>
        </button>
      </div>
      {isExpanded && children.length > 0 && (
        <ul>
          {children.map((child) => (
            <TreeNode
              key={child.uniqueId}
              unit={child}
              depth={depth + 1}
              expanded={expanded}
              selectedId={selectedId}
              onToggle={onToggle}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

function UnitDetails({
  selected,
  actions,
}: {
  selected: SelectedUnit
  actions: OrganisationActions
}) {
  const { t } = useTranslation()
  const { unit, children, positions } = selected
  const select = (id: string) => actions.setParams({ unit: id })
  const ref = { uniqueId: unit.uniqueId, code: unit.code, name: unit.name }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          {unit.path.length > 0 && (
            <nav className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              {unit.path.map((ancestor) => (
                <span
                  key={ancestor.uniqueId}
                  className="flex items-center gap-1"
                >
                  <button
                    type="button"
                    className="hover:underline"
                    onClick={() => select(ancestor.uniqueId)}
                  >
                    {ancestor.name}
                  </button>
                  <ChevronRightIcon className="size-3" />
                </span>
              ))}
            </nav>
          )}
          <CardTitle className="flex flex-wrap items-center gap-2">
            {unit.name}
            <StatusBadge isOpen={unit.isOpen} effectiveTo={unit.effectiveTo} />
          </CardTitle>
          <CardDescription>{unit.type.name}</CardDescription>
          <CardAction className="flex gap-1">
            {actions.canAudit && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("organisation.history.title")}
                onClick={() =>
                  actions.showHistory("OrgUnit", unit.uniqueId, unit.name)
                }
              >
                <HistoryIcon className="size-4" />
              </Button>
            )}
            {actions.canManage && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("organisation.unit.edit")}
                onClick={() => actions.editUnit(unit)}
              >
                <PencilIcon className="size-4" />
              </Button>
            )}
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-x-6 sm:grid-cols-2">
            <DetailTable
              rows={[
                {
                  label: t("organisation.fields.effective_from"),
                  value: formatCalendarDate(unit.effectiveFrom),
                },
                {
                  label: t("organisation.fields.effective_to"),
                  value: formatCalendarDate(unit.effectiveTo),
                },
                {
                  label: t("organisation.fields.cost_centre"),
                  value: unit.costCentre ? unit.costCentre.name : null,
                },
              ]}
            />
            <DetailTable
              rows={[
                {
                  label: t("organisation.fields.subunits"),
                  value: unit.childCount,
                },
                {
                  label: t("organisation.fields.positions"),
                  value: unit.positionCount,
                },
                {
                  label: t("organisation.fields.approved_headcount"),
                  value: unit.approvedHeadcount,
                },
              ]}
            />
          </div>
          {unit.description && (
            <p className="text-sm text-muted-foreground">{unit.description}</p>
          )}
          {actions.canManage && (
            <div className="flex flex-wrap gap-2">
              {unit.isOpen && (
                <>
                  <Button size="sm" onClick={() => actions.addUnit(ref)}>
                    <PlusIcon />
                    {t("organisation.unit.add_subunit")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => actions.addPosition(ref)}
                  >
                    <PlusIcon />
                    {t("organisation.position.add")}
                  </Button>
                </>
              )}
              {unit.effectiveTo ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    actions.run(() => reopenOrgUnit(unit.uniqueId))
                  }
                >
                  {t("organisation.reopen")}
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => actions.closeUnit(unit)}
                >
                  {t("organisation.close")}
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive"
                onClick={() =>
                  actions.confirmDelete(
                    t("organisation.unit.delete_title", { name: unit.name }),
                    t("organisation.unit.delete_text"),
                    async () => {
                      const message = await deleteOrgUnit(unit.uniqueId)
                      actions.setParams({ unit: unit.parent?.uniqueId ?? "" })
                      return message
                    }
                  )
                }
              >
                <Trash2Icon />
                {t("rbac.delete")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {children.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("organisation.fields.subunits")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("organisation.fields.name")}</TableHead>
                  <TableHead>{t("organisation.fields.level")}</TableHead>
                  <TableHead className="text-right">
                    {t("organisation.fields.positions")}
                  </TableHead>
                  <TableHead>{t("rbac.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {children.map((child) => (
                  <TableRow
                    key={child.uniqueId}
                    className="cursor-pointer"
                    onClick={() => select(child.uniqueId)}
                  >
                    <TableCell className="font-medium">{child.name}</TableCell>
                    <TableCell>{child.type.name}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {child.positionCount}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        isOpen={child.isOpen}
                        effectiveTo={child.effectiveTo}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("organisation.fields.positions")}</CardTitle>
          <CardDescription>
            {t("organisation.position.in_unit_text")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PositionTable
            positions={positions}
            actions={actions}
            showUnit={false}
          />
        </CardContent>
      </Card>
    </div>
  )
}

/** Positions with their actions; shared by the unit view and the Positions tab. */
export function PositionTable({
  positions,
  actions,
  showUnit,
}: {
  positions: Position[]
  actions: OrganisationActions
  showUnit: boolean
}) {
  const { t } = useTranslation()
  if (positions.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-muted-foreground">
        {t("organisation.position.none")}
      </p>
    )
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t("organisation.fields.title")}</TableHead>
          {showUnit && <TableHead>{t("organisation.fields.unit")}</TableHead>}
          <TableHead>{t("organisation.fields.reports_to")}</TableHead>
          <TableHead className="text-right">
            {t("organisation.fields.filled")}
          </TableHead>
          <TableHead className="text-right">
            {t("organisation.fields.vacant")}
          </TableHead>
          <TableHead>{t("rbac.status")}</TableHead>
          <TableHead className="text-right">{t("rbac.actions")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {positions.map((position) => (
          <TableRow key={position.uniqueId}>
            <TableCell>
              <div className="font-medium">{position.title}</div>
            </TableCell>
            {showUnit && (
              <TableCell>
                <button
                  type="button"
                  className="hover:underline"
                  onClick={() =>
                    actions.setParams({
                      tab: "structure",
                      unit: position.orgUnit.uniqueId,
                      q: "",
                      page: "",
                      status: "",
                    })
                  }
                >
                  {position.orgUnit.name}
                </button>
              </TableCell>
            )}
            <TableCell className="text-muted-foreground">
              {position.reportsTo?.name ?? "—"}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {position.filledCount} / {position.approvedHeadcount}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {Math.max(position.approvedHeadcount - position.filledCount, 0)}
            </TableCell>
            <TableCell>
              <StatusBadge
                isOpen={position.isOpen}
                effectiveTo={position.effectiveTo}
              />
            </TableCell>
            <TableCell className="text-right whitespace-nowrap">
              <PositionActions position={position} actions={actions} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** History, edit, close or reopen, and delete for one position. */
export function PositionActions({
  position,
  actions,
}: {
  position: Position
  actions: OrganisationActions
}) {
  const { t } = useTranslation()
  return (
    <>
      {actions.canAudit && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("organisation.history.title")}
          onClick={() =>
            actions.showHistory("Position", position.uniqueId, position.title)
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
            aria-label={t("organisation.position.edit")}
            onClick={() => actions.editPosition(position)}
          >
            <PencilIcon className="size-4" />
          </Button>
          {!position.effectiveTo && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                actions.run(() =>
                  setUnitHead(position.uniqueId, !position.isUnitHead)
                )
              }
            >
              {position.isUnitHead
                ? t("organisation.position.not_unit_head")
                : t("organisation.position.make_unit_head")}
            </Button>
          )}
          {position.effectiveTo ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                actions.run(() => reopenPosition(position.uniqueId))
              }
            >
              {t("organisation.reopen")}
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => actions.closePosition(position)}
            >
              {t("organisation.close")}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="text-destructive"
            aria-label={t("rbac.delete")}
            onClick={() =>
              actions.confirmDelete(
                t("organisation.position.delete_title", {
                  name: position.title,
                }),
                t("organisation.position.delete_text"),
                () => deletePosition(position.uniqueId)
              )
            }
          >
            <Trash2Icon className="size-4" />
          </Button>
        </>
      )}
    </>
  )
}

export function StructureTab({
  data,
  actions,
  expanded,
  onToggle,
  showClosed,
  onShowClosedChange,
}: {
  data: OrganisationData
  actions: OrganisationActions
  expanded: Record<string, OrgUnit[]>
  onToggle: (id: string) => void
  showClosed: boolean
  onShowClosedChange: (value: boolean) => void
}) {
  const { t } = useTranslation()
  const selectedId = data.selected?.unit.uniqueId ?? null

  if (data.roots.length === 0 && !showClosed) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Building2Icon />
          </EmptyMedia>
          <EmptyTitle>{t("organisation.empty.title")}</EmptyTitle>
          <EmptyDescription>{t("organisation.empty.text")}</EmptyDescription>
        </EmptyHeader>
        {actions.canManage && (
          <EmptyContent>
            <Button onClick={() => actions.addUnit(null)}>
              <PlusIcon />
              {t("organisation.unit.add_top")}
            </Button>
          </EmptyContent>
        )}
      </Empty>
    )
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(260px,1fr)_2fr]">
      <Card>
        <CardHeader>
          <CardTitle>{t("organisation.tabs.structure")}</CardTitle>
          {actions.canManage && (
            <CardAction>
              <Button
                size="icon"
                variant="ghost"
                aria-label={t("organisation.unit.add_top")}
                onClick={() => actions.addUnit(null)}
              >
                <PlusIcon className="size-4" />
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <Switch
              id="show-closed"
              size="sm"
              checked={showClosed}
              onCheckedChange={onShowClosedChange}
            />
            <Label
              htmlFor="show-closed"
              className="text-xs text-muted-foreground"
            >
              {t("organisation.show_closed")}
            </Label>
          </div>
          <ul className="-ml-1">
            {data.roots.map((unit) => (
              <TreeNode
                key={unit.uniqueId}
                unit={unit}
                depth={0}
                expanded={expanded}
                selectedId={selectedId}
                onToggle={onToggle}
                onSelect={(id) => actions.setParams({ unit: id })}
              />
            ))}
          </ul>
        </CardContent>
      </Card>

      {data.selected ? (
        <UnitDetails selected={data.selected} actions={actions} />
      ) : (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {t("organisation.pick_unit")}
        </p>
      )}
    </div>
  )
}
