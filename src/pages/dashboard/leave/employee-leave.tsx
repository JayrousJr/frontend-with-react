import { useEffect, useState } from "react"
import { useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import { PlusIcon, SlidersHorizontalIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog, FormDialog } from "@/components/form/form-kit"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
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
import { formatCalendarDate, todayIso } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import {
  ADJUSTMENT_KINDS,
  createLeaveAdjustment,
  deleteLeaveAdjustment,
  fetchLeaveAdjustments,
  fetchLeaveBalances,
  fetchLeaveRequests,
  fetchLeaveTypes,
  type AdjustmentKind,
  type LeaveAdjustment,
  type LeaveBalance,
  type LeaveRequest,
  type LeaveType,
} from "@/services/leave"
import { LeaveRequestDialog } from "./request-dialog"
import { LeaveDates, LeaveStatusBadge, UnconfirmedBadge } from "./shared"
import { days, leavePath } from "./utils"

type Data = {
  balances: LeaveBalance[]
  requests: LeaveRequest[]
  adjustments: LeaveAdjustment[]
  types: LeaveType[]
}

function AdjustmentDialog({
  employeeUniqueId,
  types,
  onClose,
  onDone,
}: {
  employeeUniqueId: string
  types: LeaveType[]
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [typeId, setTypeId] = useState(
    types.find((x) => x.category === "ANNUAL")?.uniqueId ?? ""
  )
  const [kind, setKind] = useState<AdjustmentKind>("OPENING")
  const [on, setOn] = useState(todayIso())
  const [count, setCount] = useState("")
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  return (
    <FormDialog
      title={t("leave.adjustments.new")}
      description={t("leave.adjustments.text")}
      onClose={onClose}
      isSubmitting={busy}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!typeId || !count.trim() || !reason.trim()) {
          toast.error(t("leave.adjustments.required"))
          return
        }
        setBusy(true)
        try {
          toast.success(
            await createLeaveAdjustment({
              employeeUniqueId,
              leaveTypeUniqueId: typeId,
              kind,
              effectiveOn: on,
              days: count.trim(),
              reason: reason.trim(),
            })
          )
          onClose()
          onDone()
        } catch (err) {
          toast.error(err instanceof Error ? err.message : t("general_error"))
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="adj-type">{t("leave.fields.type")}</FieldLabel>
          <ComboboxSelect
            id="adj-type"
            className="w-full"
            options={types.map((x) => ({ value: x.uniqueId, label: x.name }))}
            value={typeId}
            onValueChange={setTypeId}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="adj-kind">
            {t("leave.adjustments.kind")}
          </FieldLabel>
          <ComboboxSelect
            id="adj-kind"
            className="w-full"
            searchable={false}
            options={ADJUSTMENT_KINDS.map((k) => ({
              value: k,
              label: t(`leave.adjustments.kinds.${k}`),
            }))}
            value={kind}
            onValueChange={(v) => setKind(v as AdjustmentKind)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="adj-on">{t("leave.adjustments.on")}</FieldLabel>
          <Input
            id="adj-on"
            type="date"
            value={on}
            onChange={(e) => setOn(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="adj-days">{t("leave.fields.days")}</FieldLabel>
          <Input
            id="adj-days"
            inputMode="decimal"
            value={count}
            onChange={(e) => setCount(e.target.value)}
          />
          <FieldDescription>
            {kind === "ENCASHMENT"
              ? t("leave.adjustments.encash_hint")
              : t("leave.adjustments.days_hint")}
          </FieldDescription>
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="adj-reason">{t("leave.fields.reason")}</FieldLabel>
        <Textarea
          id="adj-reason"
          rows={2}
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

type Open =
  | { kind: "request" }
  | { kind: "adjust" }
  | { kind: "delete"; adjustment: LeaveAdjustment }
  | null

/** Balances, requests and adjustments for one employee. */
export function EmployeeLeavePanel({
  employee,
}: {
  employee: { uniqueId: string; fullName: string }
}) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [version, setVersion] = useState(0)
  const [open, setOpen] = useState<Open>(null)
  const canManage = hasPermission(user, PERMISSIONS.LEAVE.MANAGE)
  const reload = () => setVersion((v) => v + 1)

  useEffect(() => {
    let live = true
    Promise.all([
      fetchLeaveBalances(employee.uniqueId),
      fetchLeaveRequests(
        { employeeUniqueId: employee.uniqueId },
        { page: 1, limit: 50 }
      ),
      fetchLeaveAdjustments(employee.uniqueId),
      fetchLeaveTypes(),
    ])
      .then(([balances, requests, adjustments, types]) => {
        if (live)
          setData({ balances, requests: requests.data, adjustments, types })
      })
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [employee.uniqueId, version])

  if (failed) {
    return <p className="text-sm text-muted-foreground">{t("general_error")}</p>
  }
  if (!data) {
    return <p className="text-sm text-muted-foreground">{t("leave.loading")}</p>
  }

  return (
    <div className="space-y-6">
      <Card className="gap-3">
        <CardHeader>
          <CardTitle>{t("leave.balance.title")}</CardTitle>
          <CardDescription>{t("leave.balance.subtitle")}</CardDescription>
          {canManage && (
            <CardAction className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpen({ kind: "adjust" })}
              >
                <SlidersHorizontalIcon />
                {t("leave.adjustments.new")}
              </Button>
              <Button size="sm" onClick={() => setOpen({ kind: "request" })}>
                <PlusIcon />
                {t("leave.form.new_title")}
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("leave.fields.type")}</TableHead>
                <TableHead>{t("leave.balance.cycle")}</TableHead>
                <TableHead className="text-right">
                  {t("leave.balance.entitlement")}
                </TableHead>
                <TableHead className="text-right">
                  {t("leave.balance.carried")}
                </TableHead>
                <TableHead className="text-right">
                  {t("leave.balance.accrued")}
                </TableHead>
                <TableHead className="text-right">
                  {t("leave.balance.adjusted")}
                </TableHead>
                <TableHead className="text-right">
                  {t("leave.balance.taken")}
                </TableHead>
                <TableHead className="text-right">
                  {t("leave.balance.pending")}
                </TableHead>
                <TableHead className="text-right">
                  {t("leave.balance.available")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.balances.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-6 text-center text-muted-foreground"
                  >
                    {t("leave.balance.none")}
                  </TableCell>
                </TableRow>
              )}
              {data.balances.map((b) => (
                <TableRow key={b.leaveType.uniqueId}>
                  <TableCell className="font-medium">
                    <span className="flex flex-wrap items-center gap-2">
                      {b.leaveType.name}
                      {b.statutory && !b.legalConfirmed && <UnconfirmedBadge />}
                    </span>
                    {b.eligibleFrom && (
                      <div className="text-xs text-muted-foreground">
                        {t("leave.balance.eligible_from", {
                          date: formatCalendarDate(b.eligibleFrom),
                        })}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {b.cycleStart
                      ? `${formatCalendarDate(b.cycleStart)} – ${formatCalendarDate(b.cycleEnd)}`
                      : t("leave.balance.per_request")}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {b.entitlement === null
                      ? t("leave.types.no_limit")
                      : days(b.entitlement)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {b.tracked ? days(b.carried) : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {b.tracked ? days(b.accrued) : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {b.tracked ? days(b.adjusted) : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {days(b.taken)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {days(b.pending)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {b.tracked
                      ? days(b.available)
                      : t("leave.balance.untracked")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="gap-3">
        <CardHeader>
          <CardTitle>{t("leave.employee.requests")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("leave.fields.number")}</TableHead>
                <TableHead>{t("leave.fields.type")}</TableHead>
                <TableHead>{t("leave.fields.dates")}</TableHead>
                <TableHead className="text-right">
                  {t("leave.fields.days")}
                </TableHead>
                <TableHead>{t("rbac.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.requests.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-6 text-center text-muted-foreground"
                  >
                    {t("leave.employee.no_requests")}
                  </TableCell>
                </TableRow>
              )}
              {data.requests.map((r) => (
                <TableRow
                  key={r.uniqueId}
                  className="cursor-pointer"
                  onClick={() => navigate(leavePath(r.uniqueId))}
                >
                  <TableCell className="font-mono text-xs">
                    {r.number}
                  </TableCell>
                  <TableCell>{r.leaveType.name}</TableCell>
                  <TableCell>
                    <LeaveDates request={r} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {days(r.days)}
                  </TableCell>
                  <TableCell>
                    <LeaveStatusBadge status={r.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {data.adjustments.length > 0 && (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle>{t("leave.adjustments.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("leave.adjustments.on")}</TableHead>
                  <TableHead>{t("leave.fields.type")}</TableHead>
                  <TableHead>{t("leave.adjustments.kind")}</TableHead>
                  <TableHead className="text-right">
                    {t("leave.fields.days")}
                  </TableHead>
                  <TableHead>{t("leave.fields.reason")}</TableHead>
                  <TableHead>{t("leave.adjustments.by")}</TableHead>
                  {canManage && <TableHead className="w-12" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.adjustments.map((a) => (
                  <TableRow key={a.uniqueId}>
                    <TableCell className="tabular-nums">
                      {formatCalendarDate(a.effectiveOn)}
                    </TableCell>
                    <TableCell>{a.leaveType.name}</TableCell>
                    <TableCell>
                      {t(`leave.adjustments.kinds.${a.kind}`)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {Number(a.days) > 0 ? `+${days(a.days)}` : days(a.days)}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {a.reason}
                    </TableCell>
                    <TableCell>{a.createdBy ?? "—"}</TableCell>
                    {canManage && (
                      <TableCell>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={t("rbac.delete")}
                          onClick={() =>
                            setOpen({ kind: "delete", adjustment: a })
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
          </CardContent>
        </Card>
      )}

      {open?.kind === "request" && (
        <LeaveRequestDialog
          types={data.types}
          employee={employee}
          onClose={() => setOpen(null)}
          onSaved={reload}
        />
      )}
      {open?.kind === "adjust" && (
        <AdjustmentDialog
          employeeUniqueId={employee.uniqueId}
          types={data.types}
          onClose={() => setOpen(null)}
          onDone={reload}
        />
      )}
      {open?.kind === "delete" && (
        <ConfirmDialog
          title={t("leave.adjustments.delete")}
          description={t("leave.adjustments.delete_text")}
          onClose={() => setOpen(null)}
          onConfirm={async () => {
            const message = await deleteLeaveAdjustment(
              open.adjustment.uniqueId
            )
            reload()
            return message
          }}
        />
      )}
    </div>
  )
}
