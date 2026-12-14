import { useMemo, useState } from "react"
import { Link } from "react-router"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"
import { z } from "zod"

import {
  ConfirmDialog,
  FormDialog,
  TextareaField,
} from "@/components/form/form-kit"
import { DATE_PATTERN } from "@/components/form/refs"
import { TextField } from "@/components/form/text-field"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useSettings } from "@/context/settings-context"
import { showSaveError } from "@/lib/form-errors"
import { formatCalendarDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import {
  SALARY_RECORD_FIELDS,
  createSalaryRecord,
  deleteSalaryRecord,
  updateSalaryRecord,
  type SalaryHistoryEntry,
} from "@/services/salary"
import { contractPath } from "../contracts/utils"
import { amount } from "../payroll/utils"

type Dialog =
  | { kind: "record"; entry?: SalaryHistoryEntry }
  | { kind: "delete"; entry: SalaryHistoryEntry }
  | null

/**
 * Salary history (EMP-008): what the employee was paid and from when,
 * newest first. Contract versions supply most of it; salaries from before
 * the first contract in the system can be recorded by hand.
 */
export function EmployeeSalaryPanel({
  employeeUniqueId,
  history,
  canManage,
  onSaved,
}: {
  employeeUniqueId: string
  history: SalaryHistoryEntry[]
  canManage: boolean
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [dialog, setDialog] = useState<Dialog>(null)
  const close = () => setDialog(null)
  const current = history.find((e) => !e.upcoming)

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{t("salary.title")}</CardTitle>
          <CardDescription>
            {current
              ? t("salary.current", {
                  amount: `${current.currency} ${amount(current.basicSalary)}`,
                  date: formatCalendarDate(current.effectiveFrom),
                })
              : t("salary.text")}
          </CardDescription>
          {canManage && (
            <CardAction>
              <Button
                variant="outline"
                onClick={() => setDialog({ kind: "record" })}
              >
                <PlusIcon />
                {t("salary.record")}
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("salary.fields.period")}</TableHead>
                <TableHead className="text-right">
                  {t("salary.fields.basic")}
                </TableHead>
                <TableHead className="text-right">
                  {t("salary.fields.change")}
                </TableHead>
                <TableHead>{t("salary.fields.grade")}</TableHead>
                <TableHead>{t("salary.fields.reason")}</TableHead>
                <TableHead>{t("salary.fields.source")}</TableHead>
                {canManage && <TableHead className="w-24" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={canManage ? 7 : 6}
                    className="py-6 text-center text-muted-foreground"
                  >
                    {t("salary.empty")}
                  </TableCell>
                </TableRow>
              ) : (
                history.map((entry) => (
                  <SalaryRow
                    key={entry.uniqueId}
                    entry={entry}
                    canManage={canManage}
                    onEdit={() => setDialog({ kind: "record", entry })}
                    onDelete={() => setDialog({ kind: "delete", entry })}
                  />
                ))
              )}
            </TableBody>
          </Table>
          <p className="mt-3 text-xs text-muted-foreground">
            {t("salary.footnote")}
          </p>
        </CardContent>
      </Card>

      {dialog?.kind === "record" && (
        <SalaryRecordDialog
          employeeUniqueId={employeeUniqueId}
          entry={dialog.entry}
          onClose={close}
          onSaved={onSaved}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          title={t("salary.delete_title")}
          description={t("salary.delete_text", {
            date: formatCalendarDate(dialog.entry.effectiveFrom),
          })}
          onClose={close}
          onConfirm={async () => {
            const message = await deleteSalaryRecord(dialog.entry.uniqueId)
            onSaved()
            return message
          }}
        />
      )}
    </div>
  )
}

function SalaryRow({
  entry,
  canManage,
  onEdit,
  onDelete,
}: {
  entry: SalaryHistoryEntry
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  const grade = [
    entry.scaleName,
    entry.grade,
    entry.step != null ? t("salary.step", { step: entry.step }) : null,
  ]
    .filter(Boolean)
    .join(" · ")
  const reason =
    entry.reason ??
    (entry.newContract
      ? t("salary.new_contract")
      : entry.source === "RECORDED"
        ? null
        : t("salary.amendment"))
  const up = entry.change === "INCREASE"
  const down = entry.change === "DECREASE"

  return (
    <TableRow className={cn("align-top", entry.upcoming && "bg-muted/40")}>
      <TableCell className="whitespace-nowrap tabular-nums">
        <div className="font-medium">
          {formatCalendarDate(entry.effectiveFrom)}
        </div>
        <div className="text-xs text-muted-foreground">
          {entry.effectiveTo
            ? t("salary.until", { date: formatCalendarDate(entry.effectiveTo) })
            : entry.upcoming
              ? t("salary.upcoming")
              : t("salary.to_date")}
        </div>
      </TableCell>
      <TableCell className="text-right whitespace-nowrap tabular-nums">
        <div className="font-medium">
          {entry.currency} {amount(entry.basicSalary)}
        </div>
        {entry.allowances && Number(entry.allowances) > 0 && (
          <div className="text-xs text-muted-foreground">
            {t("salary.allowances", { amount: amount(entry.allowances) })}
          </div>
        )}
      </TableCell>
      <TableCell className="text-right whitespace-nowrap tabular-nums">
        {entry.changeAmount && entry.change !== "START" ? (
          <div
            className={cn(
              "inline-flex items-center gap-1",
              up && "text-emerald-600",
              down && "text-destructive"
            )}
          >
            {up && <ArrowUpRightIcon className="size-3.5" />}
            {down && <ArrowDownRightIcon className="size-3.5" />}
            <span>
              {up ? "+" : ""}
              {amount(entry.changeAmount)}
            </span>
            {entry.changePercent && (
              <span className="text-xs text-muted-foreground">
                ({up ? "+" : ""}
                {entry.changePercent}%)
              </span>
            )}
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">
            {t(`salary.changes.${entry.change}`)}
          </span>
        )}
      </TableCell>
      <TableCell className="text-sm">
        {grade || "—"}
        {entry.positionTitle && (
          <div className="text-xs text-muted-foreground">
            {entry.positionTitle}
          </div>
        )}
      </TableCell>
      <TableCell className="max-w-xs text-sm whitespace-normal">
        {reason ?? "—"}
        {entry.note && (
          <div className="text-xs text-muted-foreground">{entry.note}</div>
        )}
      </TableCell>
      <TableCell className="text-sm whitespace-nowrap">
        {entry.source === "CONTRACT" && entry.contractUniqueId ? (
          <Link
            to={contractPath(entry.contractUniqueId)}
            className="underline-offset-4 hover:underline"
          >
            {entry.contractNumber} v{entry.contractVersion}
          </Link>
        ) : (
          <Badge variant="secondary">{t("salary.recorded")}</Badge>
        )}
        {entry.upcoming && (
          <Badge variant="outline" className="ml-2">
            {t("salary.signed")}
          </Badge>
        )}
      </TableCell>
      {canManage && (
        <TableCell className="text-right whitespace-nowrap">
          {entry.source === "RECORDED" && (
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("salary.edit")}
                onClick={onEdit}
              >
                <PencilIcon className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                aria-label={t("rbac.delete")}
                onClick={onDelete}
              >
                <Trash2Icon className="size-4" />
              </Button>
            </>
          )}
        </TableCell>
      )}
    </TableRow>
  )
}

const MONEY = /^\d+(\.\d{1,2})?$/

function SalaryRecordDialog({
  employeeUniqueId,
  entry,
  onClose,
  onSaved,
}: {
  employeeUniqueId: string
  entry?: SalaryHistoryEntry
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const schema = useMemo(() => {
    const text = (max: number) =>
      z.string().trim().max(max, t("systemSettings.errors.too_long", { max }))
    return z.object({
      effectiveFrom: z
        .string()
        .regex(DATE_PATTERN, t("organisation.errors.date")),
      basicSalary: z
        .string()
        .trim()
        .regex(MONEY, t("salary.errors.amount"))
        .refine((v) => Number(v) > 0, t("salary.errors.amount")),
      currency: z
        .string()
        .trim()
        .regex(/^[A-Za-z]{3}$/, t("salary.errors.currency")),
      grade: text(100),
      positionTitle: text(200),
      reason: text(200),
      note: text(1000),
    })
  }, [t])
  type Values = z.infer<typeof schema>
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      effectiveFrom: entry?.effectiveFrom ?? "",
      basicSalary: entry?.basicSalary ?? "",
      currency: entry?.currency ?? settings.currency ?? "TZS",
      grade: entry?.grade ?? "",
      positionTitle: entry?.positionTitle ?? "",
      reason: entry?.reason ?? "",
      note: entry?.note ?? "",
    },
  })

  async function submit(values: Values) {
    const input = {
      effectiveFrom: values.effectiveFrom,
      basicSalary: values.basicSalary,
      currency: values.currency.toUpperCase(),
      grade: values.grade || null,
      positionTitle: values.positionTitle || null,
      reason: values.reason || null,
      note: values.note || null,
    }
    try {
      toast.success(
        entry
          ? await updateSalaryRecord({ uniqueId: entry.uniqueId, ...input })
          : await createSalaryRecord(employeeUniqueId, input)
      )
      onClose()
      onSaved()
    } catch (err) {
      showSaveError(form, err, SALARY_RECORD_FIELDS)
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={entry ? t("salary.edit") : t("salary.record")}
      description={t("salary.dialog_text")}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          control={control}
          name="effectiveFrom"
          label={t("salary.fields.effective_from")}
          type="date"
        />
        <TextField
          control={control}
          name="basicSalary"
          label={t("salary.fields.basic")}
          inputMode="decimal"
          autoComplete="off"
        />
        <TextField
          control={control}
          name="currency"
          label={t("salary.fields.currency")}
          autoComplete="off"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="grade"
          label={t("salary.fields.grade")}
          placeholder={t("salary.grade_placeholder")}
        />
        <TextField
          control={control}
          name="positionTitle"
          label={t("salary.fields.position")}
        />
      </div>
      <TextField
        control={control}
        name="reason"
        label={t("salary.fields.reason")}
        placeholder={t("salary.reason_placeholder")}
      />
      <TextareaField
        control={control}
        name="note"
        label={t("salary.fields.note")}
      />
    </FormDialog>
  )
}
