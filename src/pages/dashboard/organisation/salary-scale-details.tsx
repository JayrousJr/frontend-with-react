import { useMemo, useState } from "react"
import { Link, useLoaderData, useRevalidator } from "react-router"
import { zodResolver } from "@hookform/resolvers/zod"
import { useFieldArray, useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import {
  ArrowLeftIcon,
  HistoryIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  WandSparklesIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"
import { z } from "zod"

import {
  ConfirmDialog,
  FormDialog,
  SwitchField,
  TextareaField,
} from "@/components/form/form-kit"
import { TextField } from "@/components/form/text-field"
import { DetailTable } from "@/components/detail-table"
import { HistorySheet, type AuditLog } from "@/components/history-sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAuth } from "@/context/auth-context"
import { showSaveError } from "@/lib/form-errors"
import { formatCalendarDate, formatNumber } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { ROUTES } from "@/routes/routeConstants"
import { fetchAuditLogs } from "@/services/organisation"
import {
  createSalaryGrade,
  deleteSalaryGrade,
  updateSalaryGrade,
  type SalaryGrade,
  type SalaryScaleDetail,
} from "@/services/salary-scales"
import { ActiveBadge } from "./reference-tabs"
import { SalaryScaleDialog } from "./salary-scales-tab"

type DialogState =
  | { kind: "scale" }
  | { kind: "grade"; grade?: SalaryGrade }
  | { kind: "delete"; grade: SalaryGrade }
  | { kind: "history"; title: string; logs: AuditLog[] }

const SalaryScaleDetailsPage = () => {
  const { t } = useTranslation()
  const scale = useLoaderData() as SalaryScaleDetail
  const revalidator = useRevalidator()
  const { user } = useAuth()
  const canManage = hasPermission(user, PERMISSIONS.ORGANISATION.MANAGE)
  const canAudit = hasPermission(user, PERMISSIONS.AUDIT.READ)
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const close = () => setDialog(null)
  const refresh = () => revalidator.revalidate()
  const stepped = scale.kind === "STEPPED"
  const stepCount = Math.max(0, ...scale.grades.map((g) => g.steps.length))

  async function showHistory(entity: string, uniqueId: string, title: string) {
    try {
      const logs = await fetchAuditLogs(entity, uniqueId)
      setDialog({ kind: "history", title, logs })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }

  const amount = (value: string | null | undefined) =>
    value == null ? "—" : formatNumber(value)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Button variant="ghost" size="sm" asChild className="mb-1 -ml-2">
            <Link to={`${ROUTES.ORGANISATION}?tab=salary-scales`}>
              <ArrowLeftIcon />
              {t("organisation.tabs.salary_scales")}
            </Link>
          </Button>
          <h1 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
            {scale.name}
            <ActiveBadge active={scale.isActive} />
          </h1>
          <p className="text-sm text-muted-foreground">
            {scale.code} · {t(`salaryScales.kinds.${scale.kind}`)} ·{" "}
            {scale.currency} {t(`contracts.per.${scale.payFrequency}`)}
          </p>
        </div>
        <div className="flex gap-2">
          {canAudit && (
            <Button
              variant="outline"
              onClick={() =>
                showHistory("SalaryScale", scale.uniqueId, scale.name)
              }
            >
              <HistoryIcon />
              {t("organisation.history.title")}
            </Button>
          )}
          {canManage && (
            <>
              <Button
                variant="outline"
                onClick={() => setDialog({ kind: "scale" })}
              >
                <PencilIcon />
                {t("salaryScales.edit")}
              </Button>
              <Button onClick={() => setDialog({ kind: "grade" })}>
                <PlusIcon />
                {t("salaryScales.grade.add")}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>{t("salaryScales.fields.grades")}</CardTitle>
            <CardDescription>
              {t(`salaryScales.grades_text.${scale.kind}`, {
                currency: scale.currency,
              })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {scale.grades.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {t("salaryScales.grade.empty")}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>{t("salaryScales.grade.name")}</TableHead>
                      {stepped ? (
                        Array.from({ length: stepCount }, (_, i) => (
                          <TableHead
                            key={i}
                            className="text-right whitespace-nowrap"
                          >
                            {t("salaryScales.grade.step_n", { n: i + 1 })}
                          </TableHead>
                        ))
                      ) : (
                        <>
                          <TableHead className="text-right">
                            {t("salaryScales.grade.min")}
                          </TableHead>
                          <TableHead className="text-right">
                            {t("salaryScales.grade.max")}
                          </TableHead>
                        </>
                      )}
                      <TableHead className="text-right whitespace-nowrap">
                        {t("salaryScales.fields.used_by")}
                      </TableHead>
                      <TableHead>{t("rbac.status")}</TableHead>
                      <TableHead className="text-right">
                        {t("rbac.actions")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {scale.grades.map((grade) => (
                      <TableRow key={grade.uniqueId}>
                        <TableCell className="text-muted-foreground tabular-nums">
                          {grade.rank}
                        </TableCell>
                        <TableCell className="font-medium whitespace-nowrap">
                          {grade.name}
                          {grade.description && (
                            <div className="max-w-xs truncate text-xs font-normal text-muted-foreground">
                              {grade.description}
                            </div>
                          )}
                        </TableCell>
                        {stepped ? (
                          Array.from({ length: stepCount }, (_, i) => (
                            <TableCell
                              key={i}
                              className="text-right tabular-nums"
                            >
                              {amount(grade.steps[i]?.amount)}
                            </TableCell>
                          ))
                        ) : (
                          <>
                            <TableCell className="text-right tabular-nums">
                              {amount(grade.minAmount)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {amount(grade.maxAmount)}
                            </TableCell>
                          </>
                        )}
                        <TableCell className="text-right text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                          {t("salaryScales.usage", {
                            contracts: grade.contractCount,
                            positions: grade.positionCount,
                          })}
                        </TableCell>
                        <TableCell>
                          <ActiveBadge active={grade.isActive} />
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          {canAudit && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={t("organisation.history.title")}
                              onClick={() =>
                                showHistory(
                                  "SalaryGrade",
                                  grade.uniqueId,
                                  grade.name
                                )
                              }
                            >
                              <HistoryIcon className="size-4" />
                            </Button>
                          )}
                          {canManage && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t("salaryScales.grade.edit")}
                                onClick={() =>
                                  setDialog({ kind: "grade", grade })
                                }
                              >
                                <PencilIcon className="size-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive"
                                aria-label={t("rbac.delete")}
                                onClick={() =>
                                  setDialog({ kind: "delete", grade })
                                }
                              >
                                <Trash2Icon className="size-4" />
                              </Button>
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("salaryScales.details")}</CardTitle>
          </CardHeader>
          <CardContent>
            <DetailTable
              rows={[
                { label: t("organisation.fields.code"), value: scale.code },
                {
                  label: t("salaryScales.fields.kind"),
                  value: t(`salaryScales.kinds.${scale.kind}`),
                },
                {
                  label: t("salaryScales.fields.currency"),
                  value: scale.currency,
                },
                {
                  label: t("salaryScales.fields.pay_frequency"),
                  value: t(`contracts.frequencies.${scale.payFrequency}`),
                },
                {
                  label: t("salaryScales.fields.reference"),
                  value: scale.reference,
                },
                {
                  label: t("salaryScales.fields.effective_from"),
                  value: scale.effectiveFrom
                    ? formatCalendarDate(scale.effectiveFrom)
                    : null,
                },
                {
                  label: t("salaryScales.fields.used_by"),
                  value: t("salaryScales.usage", {
                    contracts: scale.contractCount,
                    positions: scale.positionCount,
                  }),
                },
                {
                  label: t("organisation.fields.description"),
                  value: scale.description,
                },
              ]}
            />
            <p className="mt-4 text-sm text-muted-foreground">
              {t("salaryScales.revision_note")}
            </p>
          </CardContent>
        </Card>
      </div>

      {dialog?.kind === "scale" && (
        <SalaryScaleDialog scale={scale} onClose={close} onSaved={refresh} />
      )}
      {dialog?.kind === "grade" && (
        <GradeDialog
          scale={scale}
          grade={dialog.grade}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          title={t("salaryScales.grade.delete_title", {
            name: dialog.grade.name,
          })}
          description={t("salaryScales.grade.delete_text")}
          onClose={close}
          onConfirm={async () => {
            const message = await deleteSalaryGrade(dialog.grade.uniqueId)
            refresh()
            return message
          }}
        />
      )}
      {dialog?.kind === "history" && (
        <HistorySheet title={dialog.title} logs={dialog.logs} onClose={close} />
      )}
    </div>
  )
}

export default SalaryScaleDetailsPage

const MONEY = /^\d+(\.\d{1,2})?$/
const GRADE_FIELDS = [
  "name",
  "rank",
  "description",
  "minAmount",
  "maxAmount",
  "steps",
] as const

/** Adds or edits a grade: steps on a stepped scale, a band on a banded one. */
function GradeDialog({
  scale,
  grade,
  onClose,
  onSaved,
}: {
  scale: SalaryScaleDetail
  grade?: SalaryGrade
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const stepped = scale.kind === "STEPPED"
  const schema = useMemo(() => {
    const money = z.string().trim().regex(MONEY, t("salaryScales.errors.money"))
    const optionalMoney = z
      .string()
      .trim()
      .refine((v) => v === "" || MONEY.test(v), t("salaryScales.errors.money"))
    return z
      .object({
        name: z
          .string()
          .trim()
          .min(1, t("validation.required"))
          .max(50, t("systemSettings.errors.too_long", { max: 50 })),
        rank: z.coerce
          .number<string | number>()
          .int(t("systemSettings.errors.whole_number"))
          .min(1, t("systemSettings.errors.between", { min: 1, max: 1000 }))
          .max(1000, t("systemSettings.errors.between", { min: 1, max: 1000 })),
        description: z
          .string()
          .max(2000, t("systemSettings.errors.too_long", { max: 2000 })),
        minAmount: stepped ? optionalMoney : money,
        maxAmount: stepped ? optionalMoney : money,
        steps: z.array(z.object({ amount: stepped ? money : z.string() })),
        isActive: z.boolean(),
      })
      .superRefine((v, ctx) => {
        if (stepped) {
          if (v.steps.length === 0)
            ctx.addIssue({
              code: "custom",
              path: ["steps"],
              message: t("salaryScales.errors.steps_required"),
            })
          const amounts = v.steps.map((s) => Number(s.amount))
          if (amounts.some((a, i) => i > 0 && a < amounts[i - 1]))
            ctx.addIssue({
              code: "custom",
              path: ["steps"],
              message: t("salaryScales.errors.steps_ascending"),
            })
        } else if (Number(v.maxAmount) < Number(v.minAmount)) {
          ctx.addIssue({
            code: "custom",
            path: ["maxAmount"],
            message: t("salaryScales.errors.max_below_min"),
          })
        }
      })
  }, [t, stepped])
  type Input = z.input<typeof schema>
  type Output = z.output<typeof schema>
  const nextRank = Math.max(0, ...scale.grades.map((g) => g.rank)) + 1
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: grade?.name ?? "",
      rank: grade?.rank ?? nextRank,
      description: grade?.description ?? "",
      minAmount: grade?.minAmount ?? "",
      maxAmount: grade?.maxAmount ?? "",
      steps: grade?.steps.map((s) => ({ amount: s.amount })) ?? [
        { amount: "" },
      ],
      isActive: grade?.isActive ?? true,
    },
  })
  const steps = useFieldArray({ control: form.control, name: "steps" })
  const [fill, setFill] = useState({ first: "", increment: "", count: "" })

  function fillSteps() {
    const first = Number(fill.first)
    const increment = Number(fill.increment || 0)
    const count = Math.min(50, Math.max(1, Math.trunc(Number(fill.count))))
    if (!fill.first || Number.isNaN(first) || Number.isNaN(count)) return
    steps.replace(
      Array.from({ length: count }, (_, i) => ({
        amount: String(Math.round((first + increment * i) * 100) / 100),
      }))
    )
  }

  async function submit(values: Output) {
    const input = {
      name: values.name,
      rank: values.rank,
      description: values.description.trim() || null,
      minAmount: stepped ? null : values.minAmount,
      maxAmount: stepped ? null : values.maxAmount,
      steps: stepped ? values.steps.map((s) => s.amount) : null,
      isActive: values.isActive,
    }
    try {
      toast.success(
        grade
          ? await updateSalaryGrade(grade.uniqueId, input)
          : await createSalaryGrade(scale.uniqueId, input)
      )
      onClose()
      onSaved()
    } catch (err) {
      showSaveError(form, err, GRADE_FIELDS)
    }
  }

  const { control } = form
  const stepsError = form.formState.errors.steps
  return (
    <FormDialog
      title={grade ? t("salaryScales.grade.edit") : t("salaryScales.grade.add")}
      description={t(`salaryScales.grade.dialog_text.${scale.kind}`, {
        scale: scale.name,
        currency: scale.currency,
      })}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
      wide
    >
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <TextField
          control={control}
          name="name"
          label={t("salaryScales.grade.name")}
          placeholder={t(`salaryScales.grade.name_placeholder.${scale.kind}`)}
        />
        <TextField
          control={control}
          name="rank"
          label={t("salaryScales.grade.rank")}
          type="number"
          min={1}
          max={1000}
        />
      </div>

      {stepped ? (
        <Field data-invalid={Boolean(stepsError) || undefined}>
          <FieldLabel>
            {t("salaryScales.grade.steps", { currency: scale.currency })}
          </FieldLabel>
          <div className="rounded-md border p-3">
            <div className="mb-3 grid grid-cols-[1fr_1fr_6rem_auto] items-end gap-2">
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">
                  {t("salaryScales.grade.fill_first")}
                </span>
                <Input
                  inputMode="decimal"
                  value={fill.first}
                  onChange={(e) => setFill({ ...fill, first: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">
                  {t("salaryScales.grade.fill_increment")}
                </span>
                <Input
                  inputMode="decimal"
                  value={fill.increment}
                  onChange={(e) =>
                    setFill({ ...fill, increment: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">
                  {t("salaryScales.grade.fill_count")}
                </span>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={fill.count}
                  onChange={(e) => setFill({ ...fill, count: e.target.value })}
                />
              </div>
              <Button type="button" variant="outline" onClick={fillSteps}>
                <WandSparklesIcon />
                {t("salaryScales.grade.fill")}
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">
                    {t("salaryScales.grade.step")}
                  </TableHead>
                  <TableHead>{t("salaryScales.grade.amount")}</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {steps.fields.map((item, index) => (
                  <TableRow key={item.id} className="hover:bg-transparent">
                    <TableCell className="tabular-nums">{index + 1}</TableCell>
                    <TableCell>
                      <Input
                        inputMode="decimal"
                        aria-label={t("salaryScales.grade.step_n", {
                          n: index + 1,
                        })}
                        aria-invalid={
                          Boolean(stepsError?.[index]?.amount) || undefined
                        }
                        {...form.register(`steps.${index}.amount`)}
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("salaryScales.grade.remove_step")}
                        disabled={steps.fields.length === 1}
                        onClick={() => steps.remove(index)}
                      >
                        <XIcon className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-2"
              disabled={steps.fields.length >= 50}
              onClick={() => steps.append({ amount: "" })}
            >
              <PlusIcon />
              {t("salaryScales.grade.add_step")}
            </Button>
          </div>
          <FieldError
            errors={[
              stepsError?.root ??
                (stepsError?.message ? stepsError : undefined) ??
                stepsError?.find?.((s) => s?.amount)?.amount,
            ]}
          />
        </Field>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            control={control}
            name="minAmount"
            label={t("salaryScales.grade.min_currency", {
              currency: scale.currency,
            })}
            inputMode="decimal"
          />
          <TextField
            control={control}
            name="maxAmount"
            label={t("salaryScales.grade.max_currency", {
              currency: scale.currency,
            })}
            inputMode="decimal"
          />
        </div>
      )}

      <TextareaField
        control={control}
        name="description"
        label={t("organisation.fields.description")}
      />
      {grade && (
        <SwitchField
          control={control}
          name="isActive"
          label={t("organisation.fields.active")}
          description={t("salaryScales.grade.active_text")}
        />
      )}
      {grade && grade.contractCount > 0 && (
        <Badge variant="outline" className="w-fit">
          {t("salaryScales.grade.used_note", { count: grade.contractCount })}
        </Badge>
      )}
    </FormDialog>
  )
}
