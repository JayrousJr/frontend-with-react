import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form"
import { Link, useLoaderData, useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import { PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { z } from "zod"

import { ComboboxField } from "@/components/form/combobox-field"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { TextareaField } from "@/components/form/form-kit"
import { DATE_PATTERN, refOptions, withCurrent } from "@/components/form/refs"
import { TextField } from "@/components/form/text-field"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { showSaveError } from "@/lib/form-errors"
import { formatCurrency, formatNumber } from "@/lib/format"
import { gradeLabel } from "@/services/salary-scales"
import {
  PAY_FREQUENCIES,
  createContract,
  updateContract,
  type ContractDetail,
  type ContractTermsInput,
  type PayFrequency,
} from "@/services/contracts"
import type { EmploymentType } from "@/services/employees"
import { employeePath } from "../employees/utils"
import type { ContractFormData } from "./loader"
import { contractPath } from "./utils"

/** The form's fields as the server names them in errors. */
const SERVER_FIELDS = [
  "contractType",
  "positionUniqueId",
  "startDate",
  "endDate",
  "basicSalary",
  "salaryGradeUniqueId",
  "salaryStep",
  "currency",
  "payFrequency",
  "weeklyHours",
  "workingSchedule",
  "probationMonths",
  "noticePeriodDays",
  "employerName",
  "governingFramework",
  "otherTerms",
  "amendmentReason",
] as const

const MONEY = /^\d{1,13}(\.\d{1,2})?$/

function useSchema(data: ContractFormData) {
  const { t } = useTranslation()
  const { defaults, grades } = data
  return useMemo(() => {
    const required = t("contracts.form.required")
    const whole = (max: number) =>
      z
        .string()
        .trim()
        .refine(
          (v) => v === "" || (/^\d+$/.test(v) && Number(v) <= max),
          t("contracts.form.whole_number", { max })
        )
    return z
      .object({
        contractType: z.string().min(1, required),
        positionUniqueId: z.string().min(1, required),
        startDate: z.string().regex(DATE_PATTERN, required),
        endDate: z.string(),
        payBasis: z.enum(["GRADED", "UNGRADED"]),
        salaryGradeUniqueId: z.string(),
        salaryStep: z.string(),
        basicSalary: z.string().trim(),
        currency: z
          .string()
          .trim()
          .regex(/^[A-Za-z]{3}$/, t("contracts.form.currency")),
        payFrequency: z.string().min(1, required),
        weeklyHours: z
          .string()
          .trim()
          .refine(
            (v) =>
              v === "" ||
              (/^\d+(\.\d)?$/.test(v) && Number(v) > 0 && Number(v) <= 45),
            t("contracts.form.hours")
          ),
        workingSchedule: z.string().max(500),
        probationMonths: whole(defaults.maxProbationMonths),
        noticePeriodDays: whole(365),
        employerName: z.string().trim().min(1, required).max(200),
        governingFramework: z.string().trim().min(1, required).max(200),
        otherTerms: z.string().max(10000),
        amendmentReason: z.string().max(1000),
        allowances: z
          .array(
            z.object({
              name: z.string().trim().min(1, required).max(100),
              amount: z
                .string()
                .trim()
                .refine(
                  (v) => v === "" || MONEY.test(v),
                  t("contracts.form.money")
                ),
              note: z.string().max(300),
              componentUniqueId: z.string(),
            })
          )
          .max(30),
      })
      .superRefine((v, ctx) => {
        const grade =
          v.payBasis === "GRADED"
            ? grades.find((g) => g.uniqueId === v.salaryGradeUniqueId)
            : undefined
        if (v.payBasis === "GRADED" && !v.salaryGradeUniqueId) {
          ctx.addIssue({
            code: "custom",
            path: ["salaryGradeUniqueId"],
            message: required,
          })
        }
        if (grade?.kind === "STEPPED" && !v.salaryStep) {
          ctx.addIssue({
            code: "custom",
            path: ["salaryStep"],
            message: required,
          })
        }
        const typed = v.payBasis === "UNGRADED" || grade?.kind === "BANDED"
        if (typed && !MONEY.test(v.basicSalary)) {
          ctx.addIssue({
            code: "custom",
            path: ["basicSalary"],
            message: t("contracts.form.money"),
          })
        } else if (
          grade?.kind === "BANDED" &&
          (Number(v.basicSalary) < Number(grade.minAmount) ||
            Number(v.basicSalary) > Number(grade.maxAmount))
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["basicSalary"],
            message: t("contracts.form.within_band", {
              min: formatNumber(grade.minAmount),
              max: formatNumber(grade.maxAmount),
            }),
          })
        }
        const type = v.contractType as EmploymentType
        if (defaults.typesNeedingEndDate.includes(type) && !v.endDate) {
          ctx.addIssue({
            code: "custom",
            path: ["endDate"],
            message: t("contracts.form.end_required"),
          })
        }
        if (type === "PERMANENT" && v.endDate) {
          ctx.addIssue({
            code: "custom",
            path: ["endDate"],
            message: t("contracts.form.no_end"),
          })
        }
        if (v.endDate && v.endDate < v.startDate) {
          ctx.addIssue({
            code: "custom",
            path: ["endDate"],
            message: t("contracts.form.end_after_start"),
          })
        }
      })
  }, [t, defaults, grades])
}

type Values = z.input<ReturnType<typeof useSchema>>

const text = (v: string | number | null | undefined) =>
  v === null || v === undefined ? "" : String(v)

/** Values from the draft being edited, the contract being renewed, or the defaults. */
function initialValues(data: ContractFormData): Values {
  const { defaults, contract, renewing } = data
  const source: ContractDetail | null = contract ?? renewing
  const ungradedOnly = !defaults.useGrades
  if (source) {
    const graded = Boolean(source.salaryGrade) && !ungradedOnly
    return {
      contractType: source.contractType,
      positionUniqueId: source.position.uniqueId,
      // A renewal starts after the contract it renews.
      startDate: contract ? source.startDate : defaults.startDate,
      endDate: contract ? text(source.endDate) : "",
      payBasis: graded || !defaults.allowUngraded ? "GRADED" : "UNGRADED",
      salaryGradeUniqueId: graded ? (source.salaryGrade?.uniqueId ?? "") : "",
      salaryStep: graded ? text(source.salaryStep) : "",
      basicSalary: source.basicSalary,
      currency: source.currency,
      payFrequency: source.payFrequency,
      weeklyHours: text(source.weeklyHours),
      workingSchedule: text(source.workingSchedule),
      // A renewal for the same person needs no new probation.
      probationMonths: contract ? text(source.probationMonths) : "0",
      noticePeriodDays: text(source.noticePeriodDays),
      employerName: source.employerName,
      governingFramework: source.governingFramework,
      otherTerms: text(source.otherTerms),
      amendmentReason: contract ? text(source.amendmentReason) : "",
      allowances: source.allowances.map((a) => ({
        name: a.name,
        amount: text(a.amount),
        note: text(a.note),
        componentUniqueId: a.component?.uniqueId ?? "",
      })),
    }
  }
  return {
    contractType: defaults.allowedTypes.includes(defaults.employmentType)
      ? defaults.employmentType
      : (defaults.allowedTypes[0] ?? ""),
    positionUniqueId: defaults.position?.uniqueId ?? "",
    startDate: defaults.startDate,
    endDate: "",
    payBasis:
      defaults.useGrades && (defaults.salaryGrade || !defaults.allowUngraded)
        ? "GRADED"
        : "UNGRADED",
    salaryGradeUniqueId: defaults.salaryGrade?.uniqueId ?? "",
    salaryStep: "",
    basicSalary: "",
    currency: defaults.currency,
    payFrequency: "MONTHLY",
    weeklyHours: String(defaults.weeklyHours),
    workingSchedule: "",
    probationMonths: "6",
    noticePeriodDays: String(defaults.noticePeriodDays),
    employerName: defaults.employerName,
    governingFramework: defaults.governingFramework,
    otherTerms: "",
    amendmentReason: "",
    allowances: [],
  }
}

function toTerms(v: Values): ContractTermsInput {
  const blank = (s: string) => (s.trim() === "" ? null : s.trim())
  const int = (s: string) => (s.trim() === "" ? null : Number(s))
  const graded = v.payBasis === "GRADED"
  return {
    contractType: v.contractType as EmploymentType,
    positionUniqueId: v.positionUniqueId,
    startDate: v.startDate,
    endDate: blank(v.endDate),
    basicSalary: blank(v.basicSalary),
    salaryGradeUniqueId: graded ? blank(v.salaryGradeUniqueId) : null,
    salaryStep: graded ? int(v.salaryStep) : null,
    currency: v.currency.trim().toUpperCase(),
    payFrequency: v.payFrequency as PayFrequency,
    weeklyHours: blank(v.weeklyHours),
    workingSchedule: blank(v.workingSchedule),
    probationMonths: int(v.probationMonths),
    noticePeriodDays: int(v.noticePeriodDays),
    employerName: v.employerName.trim(),
    governingFramework: v.governingFramework.trim(),
    otherTerms: blank(v.otherTerms),
    amendmentReason: blank(v.amendmentReason),
    allowances: v.allowances.map((a) => ({
      name: a.name.trim(),
      amount: blank(a.amount),
      note: blank(a.note),
      componentUniqueId: a.componentUniqueId || null,
    })),
  }
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <FieldGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {children}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

const ContractFormPage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const data = useLoaderData() as ContractFormData
  const {
    employee,
    defaults,
    options,
    contract,
    renewing,
    grades,
    payComponents,
  } = data
  const componentOptions = [
    { value: "", label: t("contracts.form.no_component") },
    ...payComponents.map((c) => ({
      value: c.uniqueId,
      label: c.name,
    })),
  ]
  const schema = useSchema(data)
  const form = useForm<Values, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(data),
  })
  const { control } = form
  const allowances = useFieldArray({ control, name: "allowances" })
  const contractType = useWatch({ control, name: "contractType" })
  const payBasis = useWatch({ control, name: "payBasis" })
  const gradeId = useWatch({ control, name: "salaryGradeUniqueId" })
  const step = useWatch({ control, name: "salaryStep" })
  const frequency = useWatch({ control, name: "payFrequency" })
  const daily = payBasis !== "GRADED" && frequency === "DAILY"
  const graded = payBasis === "GRADED"
  const grade = graded ? grades.find((g) => g.uniqueId === gradeId) : undefined
  const stepAmount =
    grade?.kind === "STEPPED"
      ? grade.steps.find((s) => String(s.step) === step)?.amount
      : undefined
  const savedGrade = (contract ?? renewing)?.salaryGrade ?? null
  const gradeOptions = [
    ...(savedGrade && !grades.some((g) => g.uniqueId === savedGrade.uniqueId)
      ? [{ value: savedGrade.uniqueId, label: gradeLabel(savedGrade) }]
      : []),
    ...grades.map((g) => ({ value: g.uniqueId, label: gradeLabel(g) })),
  ]
  const basisOptions = [
    ...(defaults.useGrades
      ? [{ value: "GRADED", label: t("contracts.form.basis.GRADED") }]
      : []),
    ...(defaults.allowUngraded
      ? [{ value: "UNGRADED", label: t("contracts.form.basis.UNGRADED") }]
      : []),
  ]

  const typeOptions = withCurrent(
    defaults.allowedTypes.map((value) => ({
      uniqueId: value,
      name: t(`employees.values.${value}`),
    })),
    contract
      ? {
          uniqueId: contract.contractType,
          name: t(`employees.values.${contract.contractType}`),
        }
      : null
  ).map((r) => ({ value: r.uniqueId, label: r.name }))
  const positions = refOptions(
    withCurrent(
      options.positions,
      contract?.position ?? renewing?.position ?? null
    )
  )
  const noEnd = contractType === "PERMANENT"

  async function save(values: Values) {
    try {
      const terms = toTerms(values)
      const result = contract
        ? await updateContract(contract.uniqueId, terms)
        : await createContract(employee.uniqueId, terms)
      toast.success(result.message)
      navigate(contractPath(result.data.uniqueId))
    } catch (err) {
      showSaveError(form, err, SERVER_FIELDS)
    }
  }

  const title = contract
    ? t("contracts.form.edit_title", {
        number: contract.contractNumber,
        version: contract.version,
      })
    : renewing
      ? t("contracts.form.renew_title", { number: renewing.contractNumber })
      : t("contracts.form.new_title")
  const back = contract
    ? contractPath(contract.uniqueId)
    : employeePath(employee.uniqueId)

  return (
    <form
      className="space-y-6"
      noValidate
      onSubmit={form.handleSubmit((values) => save(values))}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">
            {employee.fullName} · {employee.employeeNumber}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" asChild>
            <Link to={back}>{t("actions.cancel")}</Link>
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting
              ? t("actions.saving")
              : t("contracts.form.save")}
          </Button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {t("contracts.form.draft_note")}
      </p>

      {contract && contract.version > 1 && (
        <Section title={t("contracts.form.amendment")}>
          <div className="sm:col-span-full">
            <TextareaField
              control={control}
              name="amendmentReason"
              label={t("contracts.fields.amendmentReason")}
            />
          </div>
        </Section>
      )}

      <Section
        title={t("contracts.form.engagement")}
        description={t("contracts.form.engagement_text")}
      >
        <ComboboxField
          control={control}
          name="contractType"
          label={t("contracts.fields.contractType")}
          options={typeOptions}
          searchable={false}
        />
        <ComboboxField
          control={control}
          name="positionUniqueId"
          label={t("contracts.fields.position")}
          options={positions}
        />
        <TextField
          control={control}
          name="startDate"
          label={t("contracts.fields.startDate")}
          type="date"
        />
        <TextField
          control={control}
          name="endDate"
          label={t("contracts.fields.endDate")}
          type="date"
          disabled={noEnd}
          placeholder={noEnd ? t("contracts.open_ended") : undefined}
        />
        <TextField
          control={control}
          name="probationMonths"
          label={t("contracts.fields.probationMonths")}
          inputMode="numeric"
        />
        <TextField
          control={control}
          name="noticePeriodDays"
          label={t("contracts.fields.noticePeriodDays")}
          inputMode="numeric"
        />
      </Section>

      <Section
        title={t("contracts.form.pay")}
        description={
          graded
            ? t("contracts.form.graded_text")
            : t("contracts.form.ungraded_text")
        }
      >
        {basisOptions.length > 1 && (
          <ComboboxField
            control={control}
            name="payBasis"
            label={t("contracts.form.pay_basis")}
            options={basisOptions}
            searchable={false}
          />
        )}
        {graded && (
          <ComboboxField
            control={control}
            name="salaryGradeUniqueId"
            label={t("contracts.fields.salaryGrade")}
            options={gradeOptions}
            placeholder={
              grades.length === 0
                ? t("contracts.form.no_grades")
                : t("contracts.form.pick_grade")
            }
          />
        )}
        {grade?.kind === "STEPPED" && (
          <ComboboxField
            control={control}
            name="salaryStep"
            label={t("contracts.fields.salaryStep")}
            options={grade.steps.map((s) => ({
              value: String(s.step),
              label: t("contracts.form.step_option", {
                step: s.step,
                amount: formatCurrency(s.amount, grade.currency),
              }),
            }))}
            searchable={false}
          />
        )}
        {grade?.kind === "STEPPED" ? (
          <Field>
            <FieldLabel htmlFor="gradedSalary">
              {t("contracts.fields.basicSalary")}
            </FieldLabel>
            <Input
              id="gradedSalary"
              readOnly
              disabled
              value={
                stepAmount ? formatCurrency(stepAmount, grade.currency) : ""
              }
              placeholder={t("contracts.form.from_step")}
            />
          </Field>
        ) : (
          <div className="space-y-2">
            <TextField
              control={control}
              name="basicSalary"
              label={t(
                daily
                  ? "contracts.form.daily_rate"
                  : "contracts.fields.basicSalary"
              )}
              inputMode="decimal"
              placeholder={daily ? "15000" : "1250000"}
            />
            {daily && (
              <FieldDescription>
                {t("contracts.form.daily_rate_hint")}
              </FieldDescription>
            )}
            {grade?.kind === "BANDED" && (
              <FieldDescription>
                {t("contracts.form.band_hint", {
                  min: formatCurrency(grade.minAmount, grade.currency),
                  max: formatCurrency(grade.maxAmount, grade.currency),
                })}
              </FieldDescription>
            )}
          </div>
        )}
        {graded ? (
          <Field>
            <FieldLabel>{t("contracts.fields.currency")}</FieldLabel>
            <Input
              readOnly
              disabled
              value={
                grade
                  ? `${grade.currency} · ${t(`contracts.frequencies.${grade.payFrequency}`)}`
                  : ""
              }
              placeholder={t("contracts.form.from_scale")}
            />
          </Field>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <TextField
              control={control}
              name="currency"
              label={t("contracts.fields.currency")}
              maxLength={3}
            />
            <ComboboxField
              control={control}
              name="payFrequency"
              label={t("contracts.fields.payFrequency")}
              options={PAY_FREQUENCIES.map((value) => ({
                value,
                label: t(`contracts.frequencies.${value}`),
              }))}
              searchable={false}
            />
          </div>
        )}
        <TextField
          control={control}
          name="weeklyHours"
          label={t("contracts.fields.weeklyHours")}
          inputMode="decimal"
        />
        <TextField
          control={control}
          name="workingSchedule"
          label={t("contracts.fields.workingSchedule")}
          placeholder={t("contracts.form.schedule_placeholder")}
        />
      </Section>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1.5">
            <CardTitle>{t("contracts.sections.allowances")}</CardTitle>
            <CardDescription>
              {t("contracts.form.allowances_text")}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              allowances.append({
                name: "",
                amount: "",
                note: "",
                componentUniqueId: "",
              })
            }
            disabled={allowances.fields.length >= 30}
          >
            <PlusIcon />
            {t("contracts.form.add_allowance")}
          </Button>
        </CardHeader>
        <CardContent>
          {allowances.fields.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("contracts.no_allowances")}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("contracts.fields.allowance")}</TableHead>
                  {payComponents.length > 0 && (
                    <TableHead className="w-56">
                      {t("contracts.fields.pay_component")}
                    </TableHead>
                  )}
                  <TableHead className="w-44">
                    {t("contracts.fields.amount")}
                  </TableHead>
                  <TableHead>{t("contracts.fields.note")}</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {allowances.fields.map((field, i) => {
                  const errors = form.formState.errors.allowances?.[i]
                  return (
                    <TableRow key={field.id} className="align-top">
                      <TableCell>
                        <Input
                          {...form.register(`allowances.${i}.name`)}
                          aria-label={t("contracts.fields.allowance")}
                          aria-invalid={errors?.name ? true : undefined}
                          placeholder={t(
                            "contracts.form.allowance_placeholder"
                          )}
                        />
                        {errors?.name && (
                          <p className="mt-1 text-xs text-destructive">
                            {errors.name.message}
                          </p>
                        )}
                      </TableCell>
                      {payComponents.length > 0 && (
                        <TableCell>
                          <Controller
                            control={control}
                            name={`allowances.${i}.componentUniqueId`}
                            render={({ field: picked }) => (
                              <ComboboxSelect
                                className="w-full"
                                aria-label={t("contracts.fields.pay_component")}
                                options={componentOptions}
                                value={picked.value}
                                onValueChange={(value) => {
                                  picked.onChange(value)
                                  const chosen = payComponents.find(
                                    (c) => c.uniqueId === value
                                  )
                                  if (
                                    chosen &&
                                    !form.getValues(`allowances.${i}.name`)
                                  )
                                    form.setValue(
                                      `allowances.${i}.name`,
                                      chosen.name
                                    )
                                }}
                              />
                            )}
                          />
                        </TableCell>
                      )}
                      <TableCell>
                        <Input
                          {...form.register(`allowances.${i}.amount`)}
                          aria-label={t("contracts.fields.amount")}
                          aria-invalid={errors?.amount ? true : undefined}
                          inputMode="decimal"
                          placeholder={t("contracts.in_kind")}
                        />
                        {errors?.amount && (
                          <p className="mt-1 text-xs text-destructive">
                            {errors.amount.message}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <Input
                          {...form.register(`allowances.${i}.note`)}
                          aria-label={t("contracts.fields.note")}
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t("contracts.form.remove_allowance")}
                          onClick={() => allowances.remove(i)}
                        >
                          <Trash2Icon />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Section title={t("contracts.form.legal")}>
        <TextField
          control={control}
          name="employerName"
          label={t("contracts.fields.employerName")}
        />
        <TextField
          control={control}
          name="governingFramework"
          label={t("contracts.fields.governingFramework")}
        />
        <div className="sm:col-span-full">
          <TextareaField
            control={control}
            name="otherTerms"
            label={t("contracts.fields.otherTerms")}
            rows={5}
          />
        </div>
      </Section>
    </form>
  )
}

export default ContractFormPage
