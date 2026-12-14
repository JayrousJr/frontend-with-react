import { useEffect, useState } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import {
  CalculatorIcon,
  CheckIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  Trash2Icon,
  WalletIcon,
} from "lucide-react"
import { toast } from "sonner"

import { MonthPicker } from "@/components/form/month-picker"
import { ConfirmDialog, FormDialog } from "@/components/form/form-kit"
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
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/context/auth-context"
import { formatDateTime } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import type { Exit } from "@/services/exits"
import {
  fetchEmployeePayItems,
  fetchPayComponentOptions,
  type PayComponent,
  type PayItem,
} from "@/services/payroll"
import {
  SETTLEMENT_LINE_TYPES,
  addExitSettlementLine,
  approveExitSettlement,
  createExitSettlement,
  deleteExitSettlement,
  deleteExitSettlementLine,
  isDeduction,
  returnExitSettlement,
  updateExitSettlement,
  updateExitSettlementLine,
  type Settlement,
  type SettlementLine,
  type SettlementLineType,
  type SettlementStatus,
} from "@/services/settlements"
import { PayRunStatusBadge } from "../payroll/shared"
import {
  amount,
  payRunPath,
  payslipPath,
  usePeriodLabel,
} from "../payroll/utils"

type Open =
  | { kind: "settlement" }
  | { kind: "line"; line: SettlementLine | null }
  | { kind: "approve" }
  | { kind: "return" }
  | { kind: "delete" }
  | null

const STATUS_VARIANT: Record<SettlementStatus, "outline" | "secondary"> = {
  DRAFT: "outline",
  APPROVED: "secondary",
  PAID: "secondary",
}

/** Runs `action`, shows its message, and closes on success. */
function useRunner(onClose: () => void, onDone: () => void) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  async function run(action: () => Promise<string>) {
    setBusy(true)
    try {
      toast.success(await action())
      onClose()
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}

/**
 * What is owed on leaving besides the salary for the days worked (PRD
 * §15.2). Shown to payroll readers only.
 */
export function FinalPay({
  exit,
  settlement,
  onDone,
}: {
  exit: Exit
  settlement: Settlement | null
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const periodLabel = usePeriodLabel()
  const [open, setOpen] = useState<Open>(null)
  const [busyLine, setBusyLine] = useState<string | null>(null)
  if (!hasPermission(user, PERMISSIONS.PAYROLL.READ)) return null
  const canManage = hasPermission(user, PERMISSIONS.PAYROLL.MANAGE)
  const exitReady = exit.status === "APPROVED" || exit.status === "COMPLETED"
  const close = () => setOpen(null)
  const s = settlement

  async function removeLine(uniqueId: string) {
    setBusyLine(uniqueId)
    try {
      toast.success(await deleteExitSettlementLine(uniqueId))
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusyLine(null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {t("exits.final_pay.title")}
          {s && (
            <Badge variant={STATUS_VARIANT[s.status]}>
              {t(`exits.final_pay.statuses.${s.status}`)}
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          {s
            ? t(
                s.status === "PAID"
                  ? "exits.final_pay.paid_in"
                  : "exits.final_pay.due_in",
                { period: periodLabel(s.payPeriod) }
              )
            : exitReady
              ? t("exits.final_pay.none")
              : t("exits.final_pay.wait")}
        </CardDescription>
        <CardAction className="flex flex-wrap justify-end gap-2">
          {!s && exitReady && canManage && (
            <Button size="sm" onClick={() => setOpen({ kind: "settlement" })}>
              <CalculatorIcon />
              {t("exits.final_pay.prepare")}
            </Button>
          )}
          {s?.canEdit && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpen({ kind: "settlement" })}
              >
                <CalculatorIcon />
                {t("exits.final_pay.recalculate")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpen({ kind: "line", line: null })}
              >
                <PlusIcon />
                {t("exits.final_pay.add_line")}
              </Button>
            </>
          )}
          {s?.canApprove && (
            <Button size="sm" onClick={() => setOpen({ kind: "approve" })}>
              <CheckIcon />
              {t("exits.final_pay.approve")}
            </Button>
          )}
          {s?.canReturn && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setOpen({ kind: "return" })}
            >
              <RotateCcwIcon />
              {t("exits.final_pay.return")}
            </Button>
          )}
          {s?.canDelete && (
            <Button
              size="icon"
              variant="ghost"
              aria-label={t("exits.final_pay.delete")}
              onClick={() => setOpen({ kind: "delete" })}
            >
              <Trash2Icon />
            </Button>
          )}
        </CardAction>
      </CardHeader>

      {s && (
        <CardContent className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-2">
            <Table>
              <TableBody>
                {(
                  [
                    [t("exits.final_pay.contract"), s.contractNumber ?? "—"],
                    [
                      t("exits.final_pay.basic"),
                      `${amount(s.basicSalary)} ${s.currency ?? ""}`,
                    ],
                    [t("exits.final_pay.daily_rate"), amount(s.dailyRate)],
                    [
                      t("exits.final_pay.service"),
                      t("exits.final_pay.service_value", {
                        years: s.serviceYears,
                        months: s.serviceMonths,
                      }),
                    ],
                    [
                      t("exits.final_pay.notice_short"),
                      s.noticeShortfallDays === null
                        ? "—"
                        : t("contracts.days", {
                            count: s.noticeShortfallDays,
                          }),
                    ],
                    [t("exits.final_pay.leave_days"), Number(s.leaveDays)],
                  ] as [string, React.ReactNode][]
                ).map(([label, value]) => (
                  <TableRow key={label}>
                    <TableCell className="w-56 text-muted-foreground">
                      {label}
                    </TableCell>
                    <TableCell className="tabular-nums">{value}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Table>
              <TableBody>
                <TableRow>
                  <TableCell className="w-56 text-muted-foreground">
                    {t("exits.final_pay.prepared")}
                  </TableCell>
                  <TableCell>{s.preparedBy ?? "—"}</TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                    {formatDateTime(s.updatedAt)}
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="text-muted-foreground">
                    {t("exits.final_pay.approved")}
                  </TableCell>
                  <TableCell>
                    {s.approvedAt ? (s.approvedBy ?? "") : "—"}
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                    {s.approvedAt ? formatDateTime(s.approvedAt) : ""}
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="text-muted-foreground">
                    {t("exits.final_pay.pay_run")}
                  </TableCell>
                  <TableCell>
                    {s.payRunUniqueId && s.runNumber ? (
                      <span className="flex flex-wrap items-center gap-2">
                        <Link
                          to={payRunPath(s.payRunUniqueId)}
                          className="font-mono hover:underline"
                        >
                          {s.runNumber}
                        </Link>
                        {s.runStatus && (
                          <PayRunStatusBadge status={s.runStatus} />
                        )}
                      </span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {s.payslipUniqueId && (
                      <Link
                        to={payslipPath(s.payslipUniqueId)}
                        className="text-sm hover:underline"
                      >
                        {t("exits.final_pay.payslip")}
                      </Link>
                    )}
                  </TableCell>
                </TableRow>
                {s.note && (
                  <TableRow>
                    <TableCell className="text-muted-foreground">
                      {t("exits.fields.note")}
                    </TableCell>
                    <TableCell colSpan={2} className="whitespace-pre-wrap">
                      {s.note}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("exits.final_pay.fields.type")}</TableHead>
                <TableHead>{t("exits.final_pay.fields.description")}</TableHead>
                <TableHead>{t("exits.final_pay.fields.component")}</TableHead>
                <TableHead className="text-right">
                  {t("exits.final_pay.fields.days")}
                </TableHead>
                <TableHead className="text-right">
                  {t("exits.final_pay.fields.rate")}
                </TableHead>
                <TableHead className="text-right">
                  {t("exits.final_pay.fields.amount")}
                </TableHead>
                {s.canEdit && (
                  <TableHead className="text-right">
                    {t("rbac.actions")}
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {s.lines.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={s.canEdit ? 7 : 6}
                    className="text-center text-muted-foreground"
                  >
                    {t("exits.final_pay.no_lines")}
                  </TableCell>
                </TableRow>
              )}
              {s.lines.map((l) => (
                <TableRow key={l.uniqueId}>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {t(`exits.final_pay.types.${l.type}`)}
                      {!l.calculated && (
                        <Badge variant="outline">
                          {t("exits.final_pay.manual")}
                        </Badge>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {l.description}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {l.componentName ?? "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {l.quantity === null ? "—" : Number(l.quantity)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {l.rate === null ? "—" : amount(l.rate)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {isDeduction(l.type) ? "−" : ""}
                    {amount(l.amount)}
                  </TableCell>
                  {s.canEdit && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={t("actions.edit")}
                          onClick={() => setOpen({ kind: "line", line: l })}
                        >
                          <PencilIcon />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={t("exits.final_pay.remove_line")}
                          disabled={busyLine === l.uniqueId}
                          onClick={() => void removeLine(l.uniqueId)}
                        >
                          <Trash2Icon />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              {(
                [
                  [t("exits.final_pay.total_earnings"), s.totalEarnings, ""],
                  [
                    t("exits.final_pay.total_deductions"),
                    s.totalDeductions,
                    "−",
                  ],
                  [t("exits.final_pay.net_before_tax"), s.netBeforeTax, ""],
                ] as [string, string, string][]
              ).map(([label, value, sign]) => (
                <TableRow key={label}>
                  <TableCell colSpan={5}>{label}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {sign}
                    {amount(value)}
                  </TableCell>
                  {s.canEdit && <TableCell />}
                </TableRow>
              ))}
            </TableFooter>
          </Table>
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <WalletIcon className="mt-0.5 size-4 shrink-0" />
            {t("exits.final_pay.tax_note", {
              period: periodLabel(s.payPeriod),
            })}
          </p>
        </CardContent>
      )}

      {open?.kind === "settlement" && (
        <SettlementDialog
          exit={exit}
          settlement={s}
          onClose={close}
          onDone={onDone}
        />
      )}
      {open?.kind === "line" && s && (
        <LineDialog
          exit={exit}
          settlement={s}
          line={open.line}
          onClose={close}
          onDone={onDone}
        />
      )}
      {(open?.kind === "approve" || open?.kind === "return") && s && (
        <NoteDialog
          settlement={s}
          step={open.kind}
          onClose={close}
          onDone={onDone}
        />
      )}
      {open?.kind === "delete" && s && (
        <ConfirmDialog
          title={t("exits.final_pay.delete_title")}
          description={t("exits.final_pay.delete_text")}
          confirmLabel={t("exits.final_pay.delete")}
          onClose={close}
          onConfirm={async () => {
            const message = await deleteExitSettlement(s.uniqueId)
            onDone()
            return message
          }}
        />
      )}
    </Card>
  )
}

/** Starts final pay, or changes its month and leave days and recalculates. */
function SettlementDialog({
  exit,
  settlement,
  onClose,
  onDone,
}: {
  exit: Exit
  settlement: Settlement | null
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [period, setPeriod] = useState(
    settlement?.payPeriod ?? exit.lastWorkingDay.slice(0, 7)
  )
  const [leaveDays, setLeaveDays] = useState(
    settlement ? String(Number(settlement.leaveDays)) : "0"
  )
  const [note, setNote] = useState(settlement?.note ?? "")
  const { busy, run } = useRunner(onClose, onDone)
  const input = {
    payPeriod: period || null,
    leaveDays: leaveDays || "0",
    note: note.trim() || null,
  }
  return (
    <FormDialog
      title={
        settlement
          ? t("exits.final_pay.recalculate_title")
          : t("exits.final_pay.prepare_title")
      }
      description={t("exits.final_pay.prepare_text", {
        name: exit.employee.fullName,
      })}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        void run(() =>
          settlement
            ? updateExitSettlement(settlement.uniqueId, input)
            : createExitSettlement(exit.uniqueId, input)
        )
      }}
      isSubmitting={busy}
      submitLabel={
        settlement
          ? t("exits.final_pay.recalculate")
          : t("exits.final_pay.prepare")
      }
    >
      <Field>
        <FieldLabel htmlFor="settlement-period">
          {t("exits.final_pay.fields.pay_period")}
        </FieldLabel>
        <MonthPicker
          id="settlement-period"
          value={period}
          min={exit.lastWorkingDay.slice(0, 7)}
          onChange={setPeriod}
        />
        <FieldDescription>
          {t("exits.final_pay.fields.pay_period_help")}
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="settlement-leave">
          {t("exits.final_pay.leave_days")}
        </FieldLabel>
        <Input
          id="settlement-leave"
          type="number"
          className="w-32"
          min={0}
          max={365}
          step="0.5"
          value={leaveDays}
          onChange={(e) => setLeaveDays(e.target.value)}
        />
        <FieldDescription>
          {t("exits.final_pay.fields.leave_help")}
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="settlement-note">
          {t("exits.fields.note")}
        </FieldLabel>
        <Textarea
          id="settlement-note"
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

/** Adds a line by hand, or changes one. */
function LineDialog({
  exit,
  settlement,
  line,
  onClose,
  onDone,
}: {
  exit: Exit
  settlement: Settlement
  line: SettlementLine | null
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [type, setType] = useState<SettlementLineType>(
    line?.type ?? "OTHER_EARNING"
  )
  const [description, setDescription] = useState(line?.description ?? "")
  const [quantity, setQuantity] = useState(
    line?.quantity ? String(Number(line.quantity)) : ""
  )
  const [rate, setRate] = useState(line?.rate ?? "")
  const [lineAmount, setLineAmount] = useState(line?.amount ?? "")
  const [component, setComponent] = useState(line?.componentUniqueId ?? "")
  const [loan, setLoan] = useState(line?.payItemUniqueId ?? "")
  const [components, setComponents] = useState<PayComponent[]>([])
  const [loans, setLoans] = useState<PayItem[]>([])
  const { busy, run } = useRunner(onClose, onDone)

  useEffect(() => {
    void fetchPayComponentOptions().then(setComponents, () => {})
    void fetchEmployeePayItems(exit.employee.uniqueId, true).then(
      (items) =>
        setLoans(
          items.filter(
            (i) => i.totalAmount !== null && i.component.kind === "DEDUCTION"
          )
        ),
      () => {}
    )
  }, [exit.employee.uniqueId])

  const deduction = isDeduction(type)
  const isLoan = type === "LOAN_BALANCE"
  const fitting = components.filter((c) =>
    deduction
      ? c.kind === "DEDUCTION"
      : c.kind === "EARNING" || c.kind === "BENEFIT"
  )

  // Days and a rate fill the amount in.
  function figures(nextQuantity: string, nextRate: string) {
    setQuantity(nextQuantity)
    setRate(nextRate)
    const q = Number(nextQuantity)
    const r = Number(nextRate)
    if (q > 0 && r > 0)
      setLineAmount((Math.round(q * r * 100) / 100).toFixed(2))
  }

  return (
    <FormDialog
      title={
        line ? t("exits.final_pay.edit_line") : t("exits.final_pay.add_line")
      }
      description={
        line?.calculated ? t("exits.final_pay.edit_calculated") : undefined
      }
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        const input = {
          type,
          description: description.trim(),
          quantity: quantity || null,
          rate: rate || null,
          amount: lineAmount,
          componentUniqueId: isLoan ? null : component || null,
          payItemUniqueId: isLoan ? loan || null : null,
        }
        void run(() =>
          line
            ? updateExitSettlementLine(line.uniqueId, input)
            : addExitSettlementLine(settlement.uniqueId, input)
        )
      }}
      isSubmitting={busy}
      submitLabel={line ? t("actions.save") : t("exits.final_pay.add_line")}
    >
      <Field>
        <FieldLabel htmlFor="line-type">
          {t("exits.final_pay.fields.type")}
        </FieldLabel>
        <ComboboxSelect
          id="line-type"
          value={type}
          searchable={false}
          options={SETTLEMENT_LINE_TYPES.map((value) => ({
            value,
            label: `${t(`exits.final_pay.types.${value}`)} · ${
              isDeduction(value)
                ? t("exits.final_pay.deduction")
                : t("exits.final_pay.payment")
            }`,
          }))}
          onValueChange={(value) => {
            const next = value as SettlementLineType
            if (isDeduction(next) !== deduction) setComponent("")
            setType(next)
          }}
        />
      </Field>
      {isLoan ? (
        <Field>
          <FieldLabel htmlFor="line-loan">
            {t("exits.final_pay.fields.loan")}
          </FieldLabel>
          <ComboboxSelect
            id="line-loan"
            value={loan}
            placeholder={t("exits.final_pay.fields.loan_placeholder")}
            emptyText={t("exits.final_pay.fields.no_loans")}
            options={loans.map((i) => ({
              value: i.uniqueId,
              label: `${i.component.name} · ${amount(i.recovered)} / ${amount(i.totalAmount)}`,
            }))}
            onValueChange={(value) => {
              setLoan(value)
              const item = loans.find((i) => i.uniqueId === value)
              if (item?.totalAmount) {
                const left = Number(item.totalAmount) - Number(item.recovered)
                setLineAmount(Math.max(left, 0).toFixed(2))
                if (!description)
                  setDescription(`${item.component.name}: balance`)
              }
            }}
          />
        </Field>
      ) : (
        <Field>
          <FieldLabel htmlFor="line-component">
            {t("exits.final_pay.fields.component")}
          </FieldLabel>
          <ComboboxSelect
            id="line-component"
            value={component}
            placeholder={t("exits.final_pay.fields.component_placeholder")}
            options={[
              { value: "", label: t("exits.final_pay.fields.no_component") },
              ...fitting.map((c) => ({
                value: c.uniqueId,
                label: `${c.name} · ${c.code}`,
              })),
            ]}
            onValueChange={setComponent}
          />
          <FieldDescription>
            {deduction
              ? t("exits.final_pay.fields.component_help_deduction")
              : t("exits.final_pay.fields.component_help")}
          </FieldDescription>
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor="line-description">
          {t("exits.final_pay.fields.description")}
        </FieldLabel>
        <Input
          id="line-description"
          value={description}
          maxLength={200}
          required
          onChange={(e) => setDescription(e.target.value)}
        />
        <FieldDescription>
          {t("exits.final_pay.fields.description_help")}
        </FieldDescription>
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field>
          <FieldLabel htmlFor="line-days">
            {t("exits.final_pay.fields.days")}
          </FieldLabel>
          <Input
            id="line-days"
            type="number"
            min={0}
            step="0.5"
            value={quantity}
            onChange={(e) => figures(e.target.value, rate)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="line-rate">
            {t("exits.final_pay.fields.rate")}
          </FieldLabel>
          <Input
            id="line-rate"
            type="number"
            min={0}
            step="0.01"
            value={rate}
            onChange={(e) => figures(quantity, e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="line-amount">
            {t("exits.final_pay.fields.amount")}
          </FieldLabel>
          <Input
            id="line-amount"
            type="number"
            min={0.01}
            step="0.01"
            required
            value={lineAmount}
            onChange={(e) => setLineAmount(e.target.value)}
          />
        </Field>
      </div>
    </FormDialog>
  )
}

/** Approving takes an optional note; sending back needs a reason. */
function NoteDialog({
  settlement,
  step,
  onClose,
  onDone,
}: {
  settlement: Settlement
  step: "approve" | "return"
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const periodLabel = usePeriodLabel()
  const [note, setNote] = useState("")
  const { busy, run } = useRunner(onClose, onDone)
  const required = step === "return"
  return (
    <FormDialog
      title={t(`exits.final_pay.${step}_title`)}
      description={t(`exits.final_pay.${step}_text`, {
        period: periodLabel(settlement.payPeriod),
      })}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        if (required && !note.trim()) {
          toast.error(t("exits.steps.note_required"))
          return
        }
        void run(() =>
          step === "approve"
            ? approveExitSettlement(settlement.uniqueId, note.trim() || null)
            : returnExitSettlement(settlement.uniqueId, note.trim())
        )
      }}
      isSubmitting={busy}
      submitLabel={t(`exits.final_pay.${step}`)}
    >
      <Field>
        <FieldLabel htmlFor="settlement-step-note">
          {required ? t("exits.steps.reason") : t("exits.steps.note")}
        </FieldLabel>
        <Textarea
          id="settlement-step-note"
          rows={3}
          maxLength={1000}
          required={required}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}
