import { useMemo, useState } from "react"
import { Link, useLoaderData, useNavigate, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import {
  CircleAlertIcon,
  EraserIcon,
  PencilIcon,
  RepeatIcon,
  SendIcon,
  Trash2Icon,
  UndoIcon,
  UserPlusIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { EmployeePicker } from "@/components/employee-picker"
import { ConfirmDialog, FormDialog } from "@/components/form/form-kit"
import { PdfButtons } from "@/components/pdf-buttons"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/context/auth-context"
import { formatCalendarDate, formatDateTime, todayIso } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import { ROUTES } from "@/routes/routeConstants"
import { rosterPdfPath } from "@/services/documents"
import {
  addRosterMembers,
  applyShiftPattern,
  deleteRoster,
  publishRoster,
  removeRosterMember,
  renameRoster,
  reopenRoster,
  requestShiftSwap,
  setRosterShifts,
  type RosterDetail,
  type RosterMember,
  type RosterShift,
  type ShiftPattern,
  type ShiftType,
  type SwapKind,
} from "@/services/shifts"
import { employeePath } from "../employees/utils"
import type { RosterData } from "./loader"
import { useIssueText } from "./issues"
import { RosterStatusBadge, ShiftChip } from "./shared"
import { hours, rosterTitle } from "./utils"

const OFF = "__off__"
const key = (employee: string, date: string) => `${employee}|${date}`

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback
}

// ---------------------------------------------------------------------------
// Dialogs

/** A note, required or not, then an action. */
function NoteDialog({
  title,
  description,
  label,
  required,
  submitLabel,
  onClose,
  onSubmit,
}: {
  title: string
  description: string
  label: string
  required: boolean
  submitLabel: string
  onClose: () => void
  onSubmit: (note: string) => Promise<string>
}) {
  const { t } = useTranslation()
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  return (
    <FormDialog
      title={title}
      description={description}
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={submitLabel}
      onSubmit={async (e) => {
        e.preventDefault()
        if (required && !note.trim()) {
          toast.error(t("shifts.note_required"))
          return
        }
        setBusy(true)
        try {
          toast.success(await onSubmit(note.trim()))
          onClose()
        } catch (err) {
          toast.error(errorText(err, t("general_error")))
        } finally {
          setBusy(false)
        }
      }}
    >
      <Field>
        <FieldLabel htmlFor="roster-note">{label}</FieldLabel>
        <Textarea
          id="roster-note"
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

function PatternDialog({
  roster,
  patterns,
  onClose,
  onDone,
}: {
  roster: RosterDetail
  patterns: ShiftPattern[]
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [pattern, setPattern] = useState(patterns[0]?.uniqueId ?? "")
  const [chosen, setChosen] = useState<string[]>([])
  const [first, setFirst] = useState("0")
  const [stagger, setStagger] = useState("0")
  const [overwrite, setOverwrite] = useState(false)
  const [busy, setBusy] = useState(false)
  const length = patterns.find((p) => p.uniqueId === pattern)?.days.length ?? 1
  const toggle = (id: string, on: boolean) =>
    setChosen((c) => (on ? [...c, id] : c.filter((x) => x !== id)))
  return (
    <FormDialog
      title={t("shifts.fill.title")}
      description={t("shifts.fill.help")}
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t("shifts.fill.action")}
      wide
      onSubmit={async (e) => {
        e.preventDefault()
        if (!pattern || chosen.length === 0) {
          toast.error(t("shifts.fill.required"))
          return
        }
        setBusy(true)
        // Staff in grid order, each starting `stagger` days further on.
        const order = roster.members
          .map((m) => m.employee.uniqueId)
          .filter((id) => chosen.includes(id))
        try {
          toast.success(
            await applyShiftPattern({
              rosterUniqueId: roster.uniqueId,
              patternUniqueId: pattern,
              overwrite,
              rows: order.map((id, i) => ({
                employeeUniqueId: id,
                startDay: (Number(first) + i * (Number(stagger) || 0)) % length,
              })),
            })
          )
          onClose()
          onDone()
        } catch (err) {
          toast.error(errorText(err, t("general_error")))
        } finally {
          setBusy(false)
        }
      }}
    >
      {patterns.length === 0 ? (
        <Alert>
          <AlertDescription>{t("shifts.fill.no_patterns")}</AlertDescription>
        </Alert>
      ) : (
        <>
          <Field>
            <FieldLabel htmlFor="fill-pattern">
              {t("shifts.fill.pattern")}
            </FieldLabel>
            <ComboboxSelect
              id="fill-pattern"
              className="w-full"
              options={patterns.map((p) => ({
                value: p.uniqueId,
                label: `${p.name} · ${t("shifts.patterns.days", { count: p.days.length })}`,
              }))}
              value={pattern}
              onValueChange={(v) => {
                setPattern(v)
                setFirst("0")
              }}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="fill-first">
                {t("shifts.fill.first_day")}
              </FieldLabel>
              <ComboboxSelect
                id="fill-first"
                className="w-full"
                searchable={false}
                options={Array.from({ length }, (_, i) => ({
                  value: String(i),
                  label: t("shifts.patterns.day", { n: i + 1 }),
                }))}
                value={first}
                onValueChange={setFirst}
              />
              <FieldDescription>
                {t("shifts.fill.first_day_help")}
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="fill-stagger">
                {t("shifts.fill.stagger")}
              </FieldLabel>
              <Input
                id="fill-stagger"
                type="number"
                min={0}
                max={55}
                value={stagger}
                onChange={(e) => setStagger(e.target.value)}
              />
              <FieldDescription>
                {t("shifts.fill.stagger_help")}
              </FieldDescription>
            </Field>
          </div>
          <Field>
            <div className="flex items-center justify-between">
              <FieldLabel>{t("shifts.fill.staff")}</FieldLabel>
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() =>
                  setChosen(
                    chosen.length === roster.members.length
                      ? []
                      : roster.members.map((m) => m.employee.uniqueId)
                  )
                }
              >
                {chosen.length === roster.members.length
                  ? t("shifts.fill.none")
                  : t("shifts.fill.all")}
              </Button>
            </div>
            <div className="grid max-h-56 gap-2 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">
              {roster.members.map((m) => (
                <label
                  key={m.employee.uniqueId}
                  className="flex items-center gap-2 text-sm"
                >
                  <Checkbox
                    checked={chosen.includes(m.employee.uniqueId)}
                    onCheckedChange={(on) =>
                      toggle(m.employee.uniqueId, on === true)
                    }
                  />
                  {m.employee.fullName}
                </label>
              ))}
            </div>
          </Field>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="fill-overwrite">
                {t("shifts.fill.overwrite")}
              </FieldLabel>
              <FieldDescription>
                {t("shifts.fill.overwrite_help")}
              </FieldDescription>
            </FieldContent>
            <Switch
              id="fill-overwrite"
              checked={overwrite}
              onCheckedChange={setOverwrite}
            />
          </Field>
        </>
      )}
    </FormDialog>
  )
}

function AddStaffDialog({
  roster,
  onClose,
  onDone,
}: {
  roster: RosterDetail
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [employee, setEmployee] = useState("")
  const [busy, setBusy] = useState(false)
  return (
    <FormDialog
      title={t("shifts.add_staff.title")}
      description={t("shifts.add_staff.help")}
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t("shifts.add_staff.action")}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!employee) return
        setBusy(true)
        try {
          toast.success(await addRosterMembers(roster.uniqueId, [employee]))
          onClose()
          onDone()
        } catch (err) {
          toast.error(errorText(err, t("general_error")))
        } finally {
          setBusy(false)
        }
      }}
    >
      <Field>
        <FieldLabel htmlFor="add-staff">
          {t("shifts.add_staff.employee")}
        </FieldLabel>
        <EmployeePicker
          id="add-staff"
          value={employee}
          onChange={setEmployee}
          exclude={roster.members.map((m) => m.employee.uniqueId)}
        />
      </Field>
    </FormDialog>
  )
}

function SwapDialog({
  shift,
  roster,
  onClose,
  onDone,
}: {
  shift: RosterShift
  roster: RosterDetail
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [kind, setKind] = useState<SwapKind>("SWAP")
  const [other, setOther] = useState("")
  const [cover, setCover] = useState("")
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const today = todayIso()
  const others = roster.shifts
    .filter(
      (s) => s.employee.uniqueId !== shift.employee.uniqueId && s.date >= today
    )
    .map((s) => ({
      value: s.uniqueId,
      label: `${s.employee.fullName} · ${formatCalendarDate(s.date)} · ${s.shiftType.name}`,
    }))
  return (
    <FormDialog
      title={t("shifts.swap.title")}
      description={t("shifts.swap.help", {
        name: shift.employee.fullName,
        shift: shift.shiftType.name,
        date: formatCalendarDate(shift.date),
      })}
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t("shifts.swap.action")}
      onSubmit={async (e) => {
        e.preventDefault()
        if ((kind === "SWAP" ? !other : !cover) || !reason.trim()) {
          toast.error(t("shifts.swap.required"))
          return
        }
        setBusy(true)
        try {
          toast.success(
            await requestShiftSwap({
              kind,
              shiftUniqueId: shift.uniqueId,
              otherShiftUniqueId: kind === "SWAP" ? other : null,
              coverEmployeeUniqueId: kind === "COVER" ? cover : null,
              reason: reason.trim(),
            })
          )
          onClose()
          onDone()
        } catch (err) {
          toast.error(errorText(err, t("general_error")))
        } finally {
          setBusy(false)
        }
      }}
    >
      <Field>
        <FieldLabel htmlFor="swap-kind">{t("shifts.swap.kind")}</FieldLabel>
        <ComboboxSelect
          id="swap-kind"
          className="w-full"
          searchable={false}
          options={(["SWAP", "COVER"] as const).map((k) => ({
            value: k,
            label: t(`shifts.swap_kinds.${k}`),
          }))}
          value={kind}
          onValueChange={(v) => setKind(v as SwapKind)}
        />
      </Field>
      {kind === "SWAP" ? (
        <Field>
          <FieldLabel htmlFor="swap-other">{t("shifts.swap.other")}</FieldLabel>
          <ComboboxSelect
            id="swap-other"
            className="w-full"
            options={others}
            value={other}
            placeholder={t("shifts.swap.other_placeholder")}
            onValueChange={setOther}
          />
        </Field>
      ) : (
        <Field>
          <FieldLabel htmlFor="swap-cover">{t("shifts.swap.cover")}</FieldLabel>
          <EmployeePicker
            id="swap-cover"
            value={cover}
            onChange={setCover}
            exclude={[shift.employee.uniqueId]}
          />
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor="swap-reason">{t("shifts.swap.reason")}</FieldLabel>
        <Textarea
          id="swap-reason"
          rows={3}
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

// ---------------------------------------------------------------------------
// The grid

type Brush = string | typeof OFF | null

function Toolbar({
  types,
  brush,
  onBrush,
}: {
  types: ShiftType[]
  brush: Brush
  onBrush: (b: Brush) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">
        {t("shifts.grid.brush")}
      </span>
      {types.map((type) => (
        <button
          key={type.uniqueId}
          type="button"
          aria-pressed={brush === type.uniqueId}
          onClick={() =>
            onBrush(brush === type.uniqueId ? null : type.uniqueId)
          }
          className={cn(
            "flex items-center gap-1.5 rounded-md border px-2 py-1 text-sm",
            brush === type.uniqueId && "border-primary ring-2 ring-primary/30"
          )}
        >
          <ShiftChip type={type} />
          <span>{type.name}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {type.startTime}–{type.endTime}
          </span>
        </button>
      ))}
      <button
        type="button"
        aria-pressed={brush === OFF}
        onClick={() => onBrush(brush === OFF ? null : OFF)}
        className={cn(
          "flex items-center gap-1.5 rounded-md border px-2 py-1 text-sm",
          brush === OFF && "border-primary ring-2 ring-primary/30"
        )}
      >
        <EraserIcon className="size-4" />
        {t("shifts.grid.clear")}
      </button>
    </div>
  )
}

function RenameDialog({
  roster,
  onClose,
  onSaved,
}: {
  roster: RosterDetail
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [title, setTitle] = useState(roster.title ?? "")
  const [busy, setBusy] = useState(false)
  return (
    <FormDialog
      title={t("shifts.rosters.rename")}
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t("shifts.rosters.save_title")}
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          toast.success(await renameRoster(roster.uniqueId, title))
          onSaved()
        } catch (err) {
          toast.error(errorText(err, t("general_error")))
        } finally {
          setBusy(false)
        }
      }}
    >
      <Field>
        <FieldLabel htmlFor="roster-title">
          {t("shifts.rosters.title_label")}
        </FieldLabel>
        <Input
          id="roster-title"
          value={title}
          maxLength={120}
          autoFocus
          placeholder={t("shifts.rosters.default_title", {
            unit: roster.orgUnit.name,
          })}
          onChange={(e) => setTitle(e.target.value)}
        />
        <FieldDescription>{t("shifts.rosters.title_help")}</FieldDescription>
      </Field>
    </FormDialog>
  )
}

const RosterPage = () => {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { roster, types, patterns } = useLoaderData() as RosterData
  const revalidator = useRevalidator()
  const navigate = useNavigate()
  const issueText = useIssueText()
  const canManage = hasPermission(user, PERMISSIONS.SHIFTS.MANAGE)
  const draft = roster.status === "DRAFT"
  const editable = draft && canManage
  const today = todayIso()

  const [brush, setBrush] = useState<Brush>(null)
  // Cells changed but not saved: shift type uniqueId, or null for off.
  const [changes, setChanges] = useState<Map<string, string | null>>(
    () => new Map()
  )
  const [saving, setSaving] = useState(false)
  const [dialog, setDialog] = useState<
    | { kind: "fill" | "add" | "publish" | "reopen" | "delete" | "rename" }
    | { kind: "remove"; member: RosterMember }
    | { kind: "swap"; shift: RosterShift }
    | null
  >(null)
  const refresh = () => void revalidator.revalidate()

  const weekday = new Intl.DateTimeFormat(i18n.language, {
    weekday: "short",
    timeZone: "UTC",
  })
  const typeById = useMemo(
    () => new Map(types.map((x) => [x.uniqueId, x])),
    [types]
  )
  const shiftAt = useMemo(() => {
    const map = new Map<string, RosterShift>()
    for (const s of roster.shifts) map.set(key(s.employee.uniqueId, s.date), s)
    return map
  }, [roster.shifts])
  const leaveAt = useMemo(() => {
    const map = new Map<string, string>()
    for (const l of roster.leave)
      map.set(key(l.employeeUniqueId, l.date), l.leaveType)
    return map
  }, [roster.leave])
  const issuesAt = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const i of roster.issues) {
      const k = key(i.employee.uniqueId, i.date)
      map.set(k, [...(map.get(k) ?? []), issueText(i)])
    }
    return map
  }, [roster.issues, issueText])

  function paint(member: RosterMember, date: string) {
    if (brush === null) return
    const k = key(member.employee.uniqueId, date)
    const next = brush === OFF ? null : brush
    const saved = shiftAt.get(k)?.shiftType.uniqueId ?? null
    setChanges((prev) => {
      const copy = new Map(prev)
      if (next === saved) copy.delete(k)
      else copy.set(k, next)
      return copy
    })
  }

  async function save() {
    setSaving(true)
    try {
      const cells = [...changes].map(([k, type]) => {
        const [employeeUniqueId, date] = k.split("|")
        return { employeeUniqueId, date, shiftTypeUniqueId: type }
      })
      toast.success(await setRosterShifts(roster.uniqueId, cells))
      setChanges(new Map())
      refresh()
    } catch (err) {
      toast.error(errorText(err, t("general_error")))
    } finally {
      setSaving(false)
    }
  }

  const employed = (m: RosterMember, date: string) =>
    m.hireDate <= date && (!m.endDate || date <= m.endDate)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">
            {rosterTitle(roster, t)}
            <RosterStatusBadge status={roster.status} />
            {canManage && (
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label={t("shifts.rosters.rename")}
                title={t("shifts.rosters.rename")}
                onClick={() => setDialog({ kind: "rename" })}
              >
                <PencilIcon />
              </Button>
            )}
          </h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            {roster.title && `${roster.orgUnit.name} · `}
            {formatCalendarDate(roster.startDate)} –{" "}
            {formatCalendarDate(roster.endDate)}
            {roster.publishedAt &&
              ` · ${t("shifts.roster.published_by", {
                name: roster.publishedBy ?? "—",
                when: formatDateTime(roster.publishedAt),
              })}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PdfButtons path={rosterPdfPath(roster.uniqueId)} />
          {editable && (
            <>
              <Button
                variant="outline"
                onClick={() => setDialog({ kind: "add" })}
              >
                <UserPlusIcon />
                {t("shifts.add_staff.title")}
              </Button>
              <Button
                variant="outline"
                onClick={() => setDialog({ kind: "fill" })}
              >
                <RepeatIcon />
                {t("shifts.fill.title")}
              </Button>
              <Button
                variant="outline"
                onClick={() => setDialog({ kind: "delete" })}
              >
                <Trash2Icon />
                {t("rbac.delete")}
              </Button>
              <Button
                disabled={changes.size > 0}
                onClick={() => setDialog({ kind: "publish" })}
              >
                <SendIcon />
                {t("shifts.roster.publish")}
              </Button>
            </>
          )}
          {!draft && canManage && (
            <Button
              variant="outline"
              onClick={() => setDialog({ kind: "reopen" })}
            >
              <UndoIcon />
              {t("shifts.roster.reopen")}
            </Button>
          )}
        </div>
      </div>

      {roster.note && (
        <Alert>
          <AlertDescription>
            <span className="font-medium">{t("shifts.roster.note")}:</span>{" "}
            {roster.note}
          </AlertDescription>
        </Alert>
      )}
      {roster.pendingSwaps > 0 && (
        <Alert>
          <AlertDescription>
            {t("shifts.roster.swaps_waiting", { count: roster.pendingSwaps })}{" "}
            <Link
              to={`${ROUTES.SHIFT_SWAPS}?view=pending`}
              className="underline"
            >
              {t("shifts.roster.see_swaps")}
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="gap-3">
          <CardTitle>{t("shifts.grid.title")}</CardTitle>
          {editable ? (
            <>
              <p className="text-sm text-muted-foreground">
                {t("shifts.grid.edit_help")}
              </p>
              <Toolbar types={types} brush={brush} onBrush={setBrush} />
              {changes.size > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm">
                    {t("shifts.grid.unsaved", { count: changes.size })}
                  </span>
                  <Button size="sm" onClick={save} disabled={saving}>
                    {t("shifts.grid.save")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={saving}
                    onClick={() => setChanges(new Map())}
                  >
                    {t("shifts.grid.discard")}
                  </Button>
                </div>
              )}
            </>
          ) : (
            !draft &&
            canManage && (
              <p className="text-sm text-muted-foreground">
                {t("shifts.grid.swap_help")}
              </p>
            )
          )}
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {roster.members.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("shifts.grid.no_staff")}
            </p>
          ) : (
            <table className="w-max min-w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 min-w-48 bg-card px-2 py-1 text-left font-medium">
                    {t("shifts.grid.employee")}
                  </th>
                  {roster.days.map((d) => (
                    <th
                      key={d.date}
                      title={d.holiday ?? undefined}
                      className={cn(
                        "w-10 px-0.5 py-1 text-center text-xs font-medium",
                        (!d.workingDay || d.holiday) &&
                          "bg-muted text-muted-foreground",
                        d.holiday && "text-destructive"
                      )}
                    >
                      <div>
                        {weekday.format(new Date(`${d.date}T00:00:00Z`))}
                      </div>
                      <div className="tabular-nums">{d.date.slice(8)}</div>
                    </th>
                  ))}
                  <th className="px-2 py-1 text-right text-xs font-medium">
                    {t("shifts.grid.hours")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {roster.members.map((m) => (
                  <tr key={m.employee.uniqueId} className="border-t">
                    <td className="sticky left-0 z-10 bg-card px-2 py-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={employeePath(m.employee.uniqueId)}
                            className="block truncate font-medium hover:underline"
                          >
                            {m.employee.fullName}
                          </Link>
                          {m.positionTitle && (
                            <div className="truncate text-xs text-muted-foreground">
                              {m.positionTitle}
                            </div>
                          )}
                        </div>
                        {editable && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            aria-label={t("shifts.roster.remove_member")}
                            onClick={() =>
                              setDialog({ kind: "remove", member: m })
                            }
                          >
                            <XIcon />
                          </Button>
                        )}
                      </div>
                    </td>
                    {roster.days.map((d) => {
                      const k = key(m.employee.uniqueId, d.date)
                      const saved = shiftAt.get(k)
                      const changed = changes.has(k)
                      const pending = changes.get(k)
                      const type = changed
                        ? pending
                          ? typeById.get(pending)
                          : undefined
                        : saved?.shiftType
                      const leave = leaveAt.get(k)
                      const problems = issuesAt.get(k)
                      const inEmployment = employed(m, d.date)
                      const swappable =
                        !draft && canManage && saved && d.date >= today
                      const clickable =
                        (editable && brush !== null && inEmployment) ||
                        swappable
                      return (
                        <td
                          key={d.date}
                          title={[
                            saved &&
                              `${saved.shiftType.name} ${saved.startTime}–${saved.endTime}`,
                            leave && t("shifts.grid.on_leave", { type: leave }),
                            ...(problems ?? []),
                          ]
                            .filter(Boolean)
                            .join("\n")}
                          className={cn(
                            "relative h-9 px-0.5 text-center",
                            (!d.workingDay || d.holiday) && "bg-muted/60",
                            !inEmployment && "bg-muted",
                            changed &&
                              "outline-2 -outline-offset-2 outline-primary/60 outline-dashed",
                            clickable && "cursor-pointer hover:bg-accent"
                          )}
                          onClick={() => {
                            if (editable && inEmployment) paint(m, d.date)
                            else if (swappable)
                              setDialog({ kind: "swap", shift: saved })
                          }}
                        >
                          {type ? (
                            <ShiftChip type={type} />
                          ) : leave ? (
                            <span className="text-xs text-muted-foreground">
                              {t("shifts.grid.leave_short")}
                            </span>
                          ) : null}
                          {problems && (
                            <CircleAlertIcon className="absolute top-0.5 right-0.5 size-3 text-destructive" />
                          )}
                        </td>
                      )
                    })}
                    <td className="px-2 py-1 text-right tabular-nums">
                      {hours(m.paidMinutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {t("shifts.issues.title", { count: roster.issues.length })}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {roster.issues.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("shifts.issues.none")}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("shifts.grid.employee")}</TableHead>
                  <TableHead>{t("shifts.issues.date")}</TableHead>
                  <TableHead>{t("shifts.issues.problem")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roster.issues.map((i, index) => (
                  <TableRow
                    key={`${i.employee.uniqueId}-${i.date}-${i.code}-${index}`}
                  >
                    <TableCell className="font-medium">
                      {i.employee.fullName}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatCalendarDate(i.date)}
                    </TableCell>
                    <TableCell>{issueText(i)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {dialog?.kind === "fill" && (
        <PatternDialog
          roster={roster}
          patterns={patterns}
          onClose={() => setDialog(null)}
          onDone={refresh}
        />
      )}
      {dialog?.kind === "add" && (
        <AddStaffDialog
          roster={roster}
          onClose={() => setDialog(null)}
          onDone={refresh}
        />
      )}
      {dialog?.kind === "swap" && (
        <SwapDialog
          shift={dialog.shift}
          roster={roster}
          onClose={() => setDialog(null)}
          onDone={refresh}
        />
      )}
      {dialog?.kind === "publish" && (
        <NoteDialog
          title={t("shifts.roster.publish")}
          description={
            roster.issues.length > 0
              ? t("shifts.roster.publish_issues", {
                  count: roster.issues.length,
                })
              : t("shifts.roster.publish_text")
          }
          label={
            roster.issues.length > 0
              ? t("shifts.roster.publish_reason")
              : t("shifts.note")
          }
          required={roster.issues.length > 0}
          submitLabel={t("shifts.roster.publish")}
          onClose={() => setDialog(null)}
          onSubmit={async (note) => {
            const message = await publishRoster(roster.uniqueId, note)
            refresh()
            return message
          }}
        />
      )}
      {dialog?.kind === "rename" && (
        <RenameDialog
          roster={roster}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            refresh()
          }}
        />
      )}
      {dialog?.kind === "reopen" && (
        <NoteDialog
          title={t("shifts.roster.reopen")}
          description={t("shifts.roster.reopen_text")}
          label={t("shifts.reason")}
          required
          submitLabel={t("shifts.roster.reopen")}
          onClose={() => setDialog(null)}
          onSubmit={async (note) => {
            const message = await reopenRoster(roster.uniqueId, note)
            refresh()
            return message
          }}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          title={t("shifts.roster.delete")}
          description={t("shifts.roster.delete_text")}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const message = await deleteRoster(roster.uniqueId)
            navigate(ROUTES.SHIFT_ROSTERS)
            return message
          }}
        />
      )}
      {dialog?.kind === "remove" && (
        <ConfirmDialog
          title={t("shifts.roster.remove_member")}
          description={t("shifts.roster.remove_member_text", {
            name: dialog.member.employee.fullName,
          })}
          confirmLabel={t("shifts.roster.remove")}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const message = await removeRosterMember(
              roster.uniqueId,
              dialog.member.employee.uniqueId
            )
            refresh()
            return message
          }}
        />
      )}
    </div>
  )
}

export default RosterPage
