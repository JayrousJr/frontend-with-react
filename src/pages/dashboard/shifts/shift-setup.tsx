import { useState } from "react"
import { useLoaderData, useRevalidator, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import { MinusIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog, FormDialog } from "@/components/form/form-kit"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/context/auth-context"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import {
  SHIFT_COLOURS,
  SHIFT_KINDS,
  createShiftPattern,
  createShiftType,
  deleteShiftPattern,
  deleteShiftType,
  updateShiftPattern,
  updateShiftType,
  type ShiftKind,
  type ShiftPattern,
  type ShiftType,
} from "@/services/shifts"
import type { ShiftSetupData } from "./loader"
import { ShiftChip } from "./shared"
import { colourClass, hours } from "./utils"

const OFF = "__off__"

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback
}

function TypeDialog({
  type,
  onClose,
  onSaved,
}: {
  type?: ShiftType
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(type?.name ?? "")
  const [abbreviation, setAbbreviation] = useState(type?.abbreviation ?? "")
  const [kind, setKind] = useState<ShiftKind>(type?.kind ?? "REGULAR")
  const [start, setStart] = useState(type?.startTime ?? "08:00")
  const [end, setEnd] = useState(type?.endTime ?? "16:00")
  const [breakMinutes, setBreakMinutes] = useState(
    String(type?.breakMinutes ?? 30)
  )
  const [colour, setColour] = useState(type?.colour ?? "blue")
  const [description, setDescription] = useState(type?.description ?? "")
  const [active, setActive] = useState(type?.isActive ?? true)
  const [busy, setBusy] = useState(false)
  const overnight = end <= start

  return (
    <FormDialog
      title={type ? t("shifts.types.edit") : t("shifts.types.new")}
      onClose={onClose}
      isSubmitting={busy}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim() || !abbreviation.trim()) {
          toast.error(t("shifts.types.name_required"))
          return
        }
        setBusy(true)
        const input = {
          name: name.trim(),
          abbreviation: abbreviation.trim(),
          kind,
          startTime: start,
          endTime: end,
          breakMinutes: Number(breakMinutes) || 0,
          colour,
          description: description.trim() || null,
        }
        try {
          toast.success(
            type
              ? await updateShiftType({
                  ...input,
                  uniqueId: type.uniqueId,
                  isActive: active,
                })
              : await createShiftType(input)
          )
          onClose()
          onSaved()
        } catch (err) {
          toast.error(errorText(err, t("general_error")))
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Field>
          <FieldLabel htmlFor="shift-name">{t("shifts.types.name")}</FieldLabel>
          <Input
            id="shift-name"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="shift-abbreviation">
            {t("shifts.types.abbreviation")}
          </FieldLabel>
          <Input
            id="shift-abbreviation"
            value={abbreviation}
            maxLength={3}
            onChange={(e) => setAbbreviation(e.target.value.toUpperCase())}
          />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field>
          <FieldLabel htmlFor="shift-start">
            {t("shifts.types.start")}
          </FieldLabel>
          <Input
            id="shift-start"
            type="time"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="shift-end">{t("shifts.types.end")}</FieldLabel>
          <Input
            id="shift-end"
            type="time"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
          {overnight && (
            <FieldDescription>
              {t("shifts.types.ends_next_day")}
            </FieldDescription>
          )}
        </Field>
        <Field>
          <FieldLabel htmlFor="shift-break">
            {t("shifts.types.break")}
          </FieldLabel>
          <Input
            id="shift-break"
            type="number"
            min={0}
            max={240}
            value={breakMinutes}
            onChange={(e) => setBreakMinutes(e.target.value)}
          />
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="shift-kind">{t("shifts.types.kind")}</FieldLabel>
        <ComboboxSelect
          id="shift-kind"
          className="w-full"
          searchable={false}
          options={SHIFT_KINDS.map((k) => ({
            value: k,
            label: t(`shifts.kinds.${k}`),
          }))}
          value={kind}
          onValueChange={(v) => setKind(v as ShiftKind)}
        />
        <FieldDescription>{t(`shifts.kinds_help.${kind}`)}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>{t("shifts.types.colour")}</FieldLabel>
        <div className="flex flex-wrap gap-2">
          {SHIFT_COLOURS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={t(`shifts.colours.${c}`)}
              aria-pressed={colour === c}
              onClick={() => setColour(c)}
              className={cn(
                "flex size-8 items-center justify-center rounded-md text-xs font-semibold ring-offset-background",
                colourClass(c),
                colour === c && "ring-2 ring-primary ring-offset-2"
              )}
            >
              {abbreviation || "A"}
            </button>
          ))}
        </div>
      </Field>
      <Field>
        <FieldLabel htmlFor="shift-description">
          {t("shifts.types.description")}
        </FieldLabel>
        <Textarea
          id="shift-description"
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      {type && (
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor="shift-active">
              {t("shifts.types.active_label")}
            </FieldLabel>
            <FieldDescription>{t("shifts.types.active_help")}</FieldDescription>
          </FieldContent>
          <Switch
            id="shift-active"
            checked={active}
            onCheckedChange={setActive}
          />
        </Field>
      )}
    </FormDialog>
  )
}

function PatternDialog({
  pattern,
  types,
  onClose,
  onSaved,
}: {
  pattern?: ShiftPattern
  types: ShiftType[]
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(pattern?.name ?? "")
  const [description, setDescription] = useState(pattern?.description ?? "")
  const [days, setDays] = useState<string[]>(
    pattern?.days.map((d) => d.shiftType?.uniqueId ?? OFF) ?? [
      OFF,
      OFF,
      OFF,
      OFF,
      OFF,
      OFF,
      OFF,
    ]
  )
  const [busy, setBusy] = useState(false)
  const active = types.filter((x) => x.isActive)
  const options = [
    { value: OFF, label: t("shifts.patterns.off") },
    ...active.map((x) => ({
      value: x.uniqueId,
      label: `${x.abbreviation} · ${x.name}`,
    })),
  ]

  return (
    <FormDialog
      title={pattern ? t("shifts.patterns.edit") : t("shifts.patterns.new")}
      description={t("shifts.patterns.dialog_help")}
      onClose={onClose}
      isSubmitting={busy}
      wide
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) {
          toast.error(t("shifts.patterns.name_required"))
          return
        }
        setBusy(true)
        const input = {
          name: name.trim(),
          description: description.trim() || null,
          days: days.map((d) => (d === OFF ? null : d)),
        }
        try {
          toast.success(
            pattern
              ? await updateShiftPattern({
                  ...input,
                  uniqueId: pattern.uniqueId,
                })
              : await createShiftPattern(input)
          )
          onClose()
          onSaved()
        } catch (err) {
          toast.error(errorText(err, t("general_error")))
        } finally {
          setBusy(false)
        }
      }}
    >
      <Field>
        <FieldLabel htmlFor="pattern-name">
          {t("shifts.patterns.name")}
        </FieldLabel>
        <Input
          id="pattern-name"
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="pattern-description">
          {t("shifts.patterns.description")}
        </FieldLabel>
        <Textarea
          id="pattern-description"
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field>
        <div className="flex items-center justify-between gap-2">
          <FieldLabel>
            {t("shifts.patterns.cycle", { count: days.length })}
          </FieldLabel>
          <div className="flex gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={t("shifts.patterns.remove_day")}
              disabled={days.length <= 1}
              onClick={() => setDays((d) => d.slice(0, -1))}
            >
              <MinusIcon />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={t("shifts.patterns.add_day")}
              disabled={days.length >= 56}
              onClick={() => setDays((d) => [...d, OFF])}
            >
              <PlusIcon />
            </Button>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {days.map((value, index) => (
            <div key={index} className="flex items-center gap-2">
              <span className="w-12 shrink-0 text-xs text-muted-foreground tabular-nums">
                {t("shifts.patterns.day", { n: index + 1 })}
              </span>
              <ComboboxSelect
                className="w-full"
                searchable={false}
                options={options}
                value={value}
                onValueChange={(v) =>
                  setDays((d) => d.map((x, i) => (i === index ? v : x)))
                }
              />
            </div>
          ))}
        </div>
      </Field>
    </FormDialog>
  )
}

const VIEWS = ["types", "patterns"] as const

/** Shift types and rotation patterns, in two tabs. */
const ShiftSetupPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { types, patterns } = useLoaderData() as ShiftSetupData
  const revalidator = useRevalidator()
  const [params, setParams] = useSearchParams()
  const view = params.get("tab") === "patterns" ? "patterns" : "types"
  const canConfigure = hasPermission(user, PERMISSIONS.SHIFTS.CONFIGURE)
  const [editingType, setEditingType] = useState<ShiftType | "new" | null>(null)
  const [editingPattern, setEditingPattern] = useState<
    ShiftPattern | "new" | null
  >(null)
  const [deleting, setDeleting] = useState<
    | { kind: "type"; type: ShiftType }
    | { kind: "pattern"; pattern: ShiftPattern }
    | null
  >(null)
  const refresh = () => void revalidator.revalidate()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("shifts.setup.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("shifts.setup.subtitle")}
          </p>
        </div>
        {canConfigure && (
          <Button
            onClick={() =>
              view === "types"
                ? setEditingType("new")
                : setEditingPattern("new")
            }
          >
            <PlusIcon />
            {view === "types"
              ? t("shifts.types.new")
              : t("shifts.patterns.new")}
          </Button>
        )}
      </div>

      <Tabs
        value={view}
        onValueChange={(next) =>
          setParams(next === "types" ? {} : { tab: next }, { replace: true })
        }
      >
        <TabsList variant="line">
          {VIEWS.map((v) => (
            <TabsTrigger key={v} value={v}>
              {t(`shifts.setup.${v}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {view === "types" ? (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("shifts.types.name")}</TableHead>
                <TableHead>{t("shifts.types.hours")}</TableHead>
                <TableHead className="text-right">
                  {t("shifts.types.paid")}
                </TableHead>
                <TableHead className="text-right">
                  {t("shifts.types.night")}
                </TableHead>
                <TableHead>{t("shifts.types.kind")}</TableHead>
                <TableHead>{t("rbac.status")}</TableHead>
                {canConfigure && <TableHead className="w-20" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {types.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="h-20 text-center text-muted-foreground"
                  >
                    {t("dataTable.no_results")}
                  </TableCell>
                </TableRow>
              )}
              {types.map((type) => (
                <TableRow key={type.uniqueId}>
                  <TableCell>
                    <span className="flex items-center gap-2 font-medium">
                      <ShiftChip type={type} />
                      {type.name}
                    </span>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {type.startTime}–{type.endTime}
                    {type.overnight && (
                      <span className="text-muted-foreground">
                        {" "}
                        {t("shifts.types.next_day")}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {type.kind === "ON_CALL" ? "—" : hours(type.paidMinutes)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {type.kind === "ON_CALL" || type.nightMinutes === 0
                      ? "—"
                      : hours(type.nightMinutes)}
                  </TableCell>
                  <TableCell>{t(`shifts.kinds.${type.kind}`)}</TableCell>
                  <TableCell>
                    <Badge variant={type.isActive ? "secondary" : "outline"}>
                      {type.isActive
                        ? t("shifts.types.active")
                        : t("shifts.types.inactive")}
                    </Badge>
                  </TableCell>
                  {canConfigure && (
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("shifts.types.edit")}
                        onClick={() => setEditingType(type)}
                      >
                        <PencilIcon />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("rbac.delete")}
                        onClick={() => setDeleting({ kind: "type", type })}
                      >
                        <Trash2Icon />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("shifts.patterns.name")}</TableHead>
                <TableHead>{t("shifts.patterns.cycle_column")}</TableHead>
                <TableHead className="text-right">
                  {t("shifts.patterns.length")}
                </TableHead>
                {canConfigure && <TableHead className="w-20" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {patterns.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="h-20 text-center text-muted-foreground"
                  >
                    {t("shifts.patterns.empty")}
                  </TableCell>
                </TableRow>
              )}
              {patterns.map((pattern) => (
                <TableRow key={pattern.uniqueId}>
                  <TableCell>
                    <div className="font-medium">{pattern.name}</div>
                    {pattern.description && (
                      <div className="text-xs text-muted-foreground">
                        {pattern.description}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {pattern.days.map((d) =>
                        d.shiftType ? (
                          <ShiftChip key={d.position} type={d.shiftType} />
                        ) : (
                          <span
                            key={d.position}
                            className="inline-flex min-w-7 justify-center rounded border border-dashed px-1.5 py-0.5 text-xs text-muted-foreground"
                          >
                            {t("shifts.patterns.off_short")}
                          </span>
                        )
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {t("shifts.patterns.days", { count: pattern.days.length })}
                  </TableCell>
                  {canConfigure && (
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("shifts.patterns.edit")}
                        onClick={() => setEditingPattern(pattern)}
                      >
                        <PencilIcon />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("rbac.delete")}
                        onClick={() =>
                          setDeleting({ kind: "pattern", pattern })
                        }
                      >
                        <Trash2Icon />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {editingType && (
        <TypeDialog
          type={editingType === "new" ? undefined : editingType}
          onClose={() => setEditingType(null)}
          onSaved={refresh}
        />
      )}
      {editingPattern && (
        <PatternDialog
          pattern={editingPattern === "new" ? undefined : editingPattern}
          types={types}
          onClose={() => setEditingPattern(null)}
          onSaved={refresh}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={
            deleting.kind === "type"
              ? t("shifts.types.delete")
              : t("shifts.patterns.delete")
          }
          description={
            deleting.kind === "type"
              ? t("shifts.types.delete_text", { name: deleting.type.name })
              : t("shifts.patterns.delete_text", {
                  name: deleting.pattern.name,
                })
          }
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            const message =
              deleting.kind === "type"
                ? await deleteShiftType(deleting.type.uniqueId)
                : await deleteShiftPattern(deleting.pattern.uniqueId)
            refresh()
            return message
          }}
        />
      )}
    </div>
  )
}

export default ShiftSetupPage
