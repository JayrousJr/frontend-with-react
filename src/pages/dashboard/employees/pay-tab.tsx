import { useEffect, useMemo, useState } from "react"
import { useNavigate, useRevalidator } from "react-router"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { z } from "zod"

import { ComboboxField } from "@/components/form/combobox-field"
import { MonthPicker } from "@/components/form/month-picker"
import {
  ConfirmDialog,
  FormDialog,
  TextareaField,
} from "@/components/form/form-kit"
import { DATE_PATTERN } from "@/components/form/refs"
import { TextField } from "@/components/form/text-field"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { showSaveError } from "@/lib/form-errors"
import { formatCalendarDate, todayIso } from "@/lib/format"
import {
  PERIOD_PATTERN,
  createPayItem,
  currentPeriod,
  deletePayItem,
  fetchPayComponentOptions,
  fetchPayPreview,
  updatePayItem,
  type PayComponent,
  type PayItem,
  type PayPreview,
} from "@/services/payroll"
import type { EmployeePayslip } from "@/services/payruns"
import { KindBadge, PayRunStatusBadge, Payslip } from "../payroll/shared"
import { amount, payslipPath, usePeriodLabel } from "../payroll/utils"

type DialogState =
  { kind: "item"; item?: PayItem } | { kind: "delete"; item: PayItem }

/** Pay items beyond the contract, and what the employee would be paid. */
export function EmployeePayPanel({
  employeeUniqueId,
  items,
  payslips,
  canManage,
}: {
  employeeUniqueId: string
  items: PayItem[]
  payslips: EmployeePayslip[]
  canManage: boolean
}) {
  const { t } = useTranslation()
  const revalidator = useRevalidator()
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [period, setPeriod] = useState(currentPeriod())
  const [slip, setSlip] = useState<PayPreview | null | undefined>(undefined)
  const today = todayIso()
  const close = () => setDialog(null)
  const refresh = () => revalidator.revalidate()

  useEffect(() => {
    let live = true
    if (!PERIOD_PATTERN.test(period)) return
    fetchPayPreview(employeeUniqueId, period)
      .then((result) => live && setSlip(result))
      .catch((err) => {
        if (live) setSlip(null)
        toast.error(err instanceof Error ? err.message : t("general_error"))
      })
    return () => {
      live = false
    }
    // Items changing (revalidation) should refresh the preview too.
  }, [employeeUniqueId, period, items, t])

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("payroll.items.title")}</CardTitle>
          <CardDescription>{t("payroll.items.text")}</CardDescription>
          {canManage && (
            <CardAction>
              <Button onClick={() => setDialog({ kind: "item" })}>
                <PlusIcon />
                {t("payroll.items.add")}
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("payroll.items.component")}</TableHead>
                <TableHead className="text-right">
                  {t("payroll.items.amount")}
                </TableHead>
                <TableHead>{t("payroll.items.reference")}</TableHead>
                <TableHead>{t("payroll.rates.period")}</TableHead>
                {canManage && (
                  <TableHead className="text-right">
                    {t("rbac.actions")}
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-6 text-center text-muted-foreground"
                  >
                    {t("payroll.items.empty")}
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => {
                  const ended = Boolean(item.endDate && item.endDate < today)
                  return (
                    <TableRow
                      key={item.uniqueId}
                      className={ended ? "text-muted-foreground" : undefined}
                    >
                      <TableCell>
                        <div className="font-medium">{item.component.name}</div>
                        <div className="mt-1">
                          <KindBadge kind={item.component.kind} />
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {item.amount == null
                          ? t("payroll.items.from_rate")
                          : amount(item.amount)}
                        {item.totalAmount && (
                          <div className="text-xs text-muted-foreground">
                            {t("payroll.items.recovered_of", {
                              recovered: amount(item.recovered),
                              total: amount(item.totalAmount),
                            })}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {item.reference ?? "—"}
                        {item.note && (
                          <div className="max-w-xs truncate text-xs text-muted-foreground">
                            {item.note}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap tabular-nums">
                        {formatCalendarDate(item.startDate)}
                        {" – "}
                        {item.endDate
                          ? formatCalendarDate(item.endDate)
                          : t("payroll.rates.open_ended")}
                      </TableCell>
                      {canManage && (
                        <TableCell className="text-right whitespace-nowrap">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t("payroll.items.edit")}
                            onClick={() => setDialog({ kind: "item", item })}
                          >
                            <PencilIcon className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            aria-label={t("rbac.delete")}
                            onClick={() => setDialog({ kind: "delete", item })}
                          >
                            <Trash2Icon className="size-4" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("payroll.preview.title")}</CardTitle>
          <CardDescription>{t("payroll.preview.text")}</CardDescription>
          <CardAction>
            <MonthPicker value={period} onChange={setPeriod} />
          </CardAction>
        </CardHeader>
        <CardContent>
          {slip === undefined ? null : slip === null ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("payroll.preview.not_employed")}
            </p>
          ) : (
            <Payslip slip={slip} />
          )}
        </CardContent>
      </Card>

      <PayslipHistory payslips={payslips} />

      {dialog?.kind === "item" && (
        <PayItemDialog
          employeeUniqueId={employeeUniqueId}
          item={dialog.item}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          title={t("payroll.items.delete_title", {
            name: dialog.item.component.name,
          })}
          description={t("payroll.items.delete_text")}
          onClose={close}
          onConfirm={async () => {
            const message = await deletePayItem(dialog.item.uniqueId)
            refresh()
            return message
          }}
        />
      )}
    </div>
  )
}

const MONEY = /^\d+(\.\d{1,2})?$/
const ITEM_FIELDS = [
  "componentUniqueId",
  "amount",
  "totalAmount",
  "reference",
  "startDate",
  "endDate",
  "note",
] as const

function PayItemDialog({
  employeeUniqueId,
  item,
  onClose,
  onSaved,
}: {
  employeeUniqueId: string
  item?: PayItem
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [options, setOptions] = useState<PayComponent[]>([])

  useEffect(() => {
    let live = true
    fetchPayComponentOptions(["EARNING", "BENEFIT", "DEDUCTION"])
      .then(
        (list) =>
          live &&
          // Statutory components that apply by themselves are not given by hand.
          setOptions(
            list.filter((c) => !c.isStatutory || c.eligibility === "ENROLLED")
          )
      )
      .catch(() => live && setOptions([]))
    return () => {
      live = false
    }
  }, [])

  const schema = useMemo(() => {
    const optionalMoney = z
      .string()
      .trim()
      .refine((v) => v === "" || MONEY.test(v), t("salaryScales.errors.money"))
    const optionalDate = z
      .string()
      .refine(
        (v) => v === "" || DATE_PATTERN.test(v),
        t("organisation.errors.date")
      )
    return z.object({
      componentUniqueId: z.string().min(1, t("validation.required")),
      amount: optionalMoney,
      totalAmount: optionalMoney,
      reference: z
        .string()
        .max(100, t("systemSettings.errors.too_long", { max: 100 })),
      startDate: z.string().regex(DATE_PATTERN, t("organisation.errors.date")),
      endDate: optionalDate,
      note: z
        .string()
        .max(2000, t("systemSettings.errors.too_long", { max: 2000 })),
    })
  }, [t])
  type Input = z.input<typeof schema>
  type Output = z.output<typeof schema>
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: {
      componentUniqueId: item?.component.uniqueId ?? "",
      amount: item?.amount ?? "",
      totalAmount: item?.totalAmount ?? "",
      reference: item?.reference ?? "",
      startDate: item?.startDate ?? todayIso(),
      endDate: item?.endDate ?? "",
      note: item?.note ?? "",
    },
  })
  const { control } = form
  const componentId = useWatch({ control, name: "componentUniqueId" })
  const component =
    options.find((c) => c.uniqueId === componentId) ??
    (item ? { ...item.component } : undefined)
  const enrolment = Boolean(component?.isStatutory)
  const loan = component?.kind === "DEDUCTION" && !enrolment

  async function submit(values: Output) {
    const orNull = (v: string) => (v.trim() === "" ? null : v.trim())
    const input = {
      amount: enrolment ? null : orNull(values.amount),
      totalAmount: loan ? orNull(values.totalAmount) : null,
      reference: orNull(values.reference),
      startDate: values.startDate,
      endDate: orNull(values.endDate),
      note: orNull(values.note),
    }
    try {
      toast.success(
        item
          ? await updatePayItem({ uniqueId: item.uniqueId, ...input })
          : await createPayItem({
              ...input,
              employeeUniqueId,
              componentUniqueId: values.componentUniqueId,
            })
      )
      onClose()
      onSaved()
    } catch (err) {
      showSaveError(form, err, ITEM_FIELDS)
    }
  }

  return (
    <FormDialog
      title={item ? t("payroll.items.edit") : t("payroll.items.add")}
      description={t("payroll.items.dialog_text")}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
      wide
    >
      <ComboboxField
        control={control}
        name="componentUniqueId"
        label={t("payroll.items.component")}
        disabled={Boolean(item)}
        options={(item && !options.some((o) => o.uniqueId === componentId)
          ? [{ value: item.component.uniqueId, label: item.component.name }]
          : []
        ).concat(
          options.map((c) => ({
            value: c.uniqueId,
            label: `${c.name} · ${t(`payroll.kinds.${c.kind}`)}`,
          }))
        )}
      />
      {component && (
        <p className="text-sm text-muted-foreground">
          {enrolment
            ? t("payroll.items.enrolment_text")
            : t(`payroll.items.kind_text.${component.kind}`)}
        </p>
      )}
      {!enrolment && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            control={control}
            name="amount"
            label={t("payroll.items.amount_per_period")}
            inputMode="decimal"
          />
          {loan && (
            <TextField
              control={control}
              name="totalAmount"
              label={t("payroll.items.total_amount")}
              inputMode="decimal"
            />
          )}
        </div>
      )}
      <TextField
        control={control}
        name="reference"
        label={
          enrolment
            ? t("payroll.items.membership_number")
            : t("payroll.items.reference")
        }
        placeholder={
          enrolment ? undefined : t("payroll.items.reference_placeholder")
        }
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="startDate"
          label={t("payroll.items.start")}
          type="date"
        />
        <TextField
          control={control}
          name="endDate"
          label={t("payroll.items.end")}
          type="date"
        />
      </div>
      <TextareaField
        control={control}
        name="note"
        label={t("payroll.fields.note")}
      />
    </FormDialog>
  )
}

/** Payslips from posted months, newest first, each opening its printable page. */
function PayslipHistory({ payslips }: { payslips: EmployeePayslip[] }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const periodLabel = usePeriodLabel()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("payroll.history.title")}</CardTitle>
        <CardDescription>{t("payroll.history.text")}</CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("payroll.runs.fields.period")}</TableHead>
              <TableHead>{t("rbac.status")}</TableHead>
              <TableHead>{t("payroll.runs.fields.paid_on")}</TableHead>
              <TableHead className="text-right">
                {t("payroll.register.totals.gross")}
              </TableHead>
              <TableHead className="text-right">
                {t("payroll.register.totals.deductions")}
              </TableHead>
              <TableHead className="text-right">
                {t("payroll.register.totals.net")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payslips.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-6 text-center text-muted-foreground"
                >
                  {t("payroll.history.empty")}
                </TableCell>
              </TableRow>
            ) : (
              payslips.map((slip) => (
                <TableRow
                  key={slip.uniqueId}
                  className="cursor-pointer"
                  onClick={() => navigate(payslipPath(slip.uniqueId))}
                >
                  <TableCell>
                    <div className="font-medium">
                      {periodLabel(slip.period)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {slip.runNumber}
                    </div>
                  </TableCell>
                  <TableCell>
                    <PayRunStatusBadge status={slip.runStatus} />
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {slip.paidOn ? formatCalendarDate(slip.paidOn) : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {amount(slip.gross)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {amount(slip.totalDeductions)}
                  </TableCell>
                  <TableCell
                    className={`text-right font-medium tabular-nums${slip.runStatus === "REVERSED" ? "text-muted-foreground line-through" : ""}`}
                  >
                    {amount(slip.net)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
