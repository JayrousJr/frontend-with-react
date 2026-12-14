import { useEffect, useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useFieldArray, useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { CheckIcon, PlusIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { z } from "zod"

import { ComboboxField } from "@/components/form/combobox-field"
import {
  FormDialog,
  SwitchField,
  TextareaField,
} from "@/components/form/form-kit"
import { DATE_PATTERN } from "@/components/form/refs"
import { TextField } from "@/components/form/text-field"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { showSaveError } from "@/lib/form-errors"
import { todayIso } from "@/lib/format"
import {
  COMPONENT_KINDS,
  ELIGIBILITIES,
  PAY_BASES,
  PENSION_SCHEMES,
  RATE_METHODS,
  addPayComponentFromTemplate,
  createPayComponent,
  createPayRate,
  fetchPayComponentTemplates,
  updatePayComponent,
  updatePayRate,
  type PayComponent,
  type PayComponentTemplate,
  type PayRate,
} from "@/services/payroll"
import { KindBadge } from "./shared"
import { percent, useAppliesTo } from "./utils"

const MONEY = /^\d+(\.\d{1,2})?$/
const PERCENT = /^\d{1,3}(\.\d{1,4})?$/

const COMPONENT_FIELDS = [
  "name",
  "kind",
  "isStatutory",
  "taxDeductible",
  "eligibility",
  "pensionScheme",
  "calcOrder",
  "authority",
  "description",
  "expenseAccount",
  "liabilityAccount",
] as const

/** Adds or edits a pay component. */
export function PayComponentDialog({
  component,
  onClose,
  onSaved,
}: {
  component?: PayComponent
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const schema = useMemo(
    () =>
      z
        .object({
          code: z.string(),
          name: z
            .string()
            .trim()
            .min(1, t("validation.required"))
            .max(200, t("systemSettings.errors.too_long", { max: 200 })),
          kind: z.enum(COMPONENT_KINDS),
          isStatutory: z.boolean(),
          taxable: z.boolean(),
          pensionable: z.boolean(),
          wcfApplicable: z.boolean(),
          sdlApplicable: z.boolean(),
          taxDeductible: z.boolean(),
          eligibility: z.enum(ELIGIBILITIES),
          pensionScheme: z.string(),
          calcOrder: z.coerce
            .number<string | number>()
            .int(t("systemSettings.errors.whole_number"))
            .min(1, t("systemSettings.errors.between", { min: 1, max: 1000 }))
            .max(
              1000,
              t("systemSettings.errors.between", { min: 1, max: 1000 })
            ),
          authority: z
            .string()
            .max(100, t("systemSettings.errors.too_long", { max: 100 })),
          description: z
            .string()
            .max(2000, t("systemSettings.errors.too_long", { max: 2000 })),
          expenseAccount: z
            .string()
            .max(100, t("systemSettings.errors.too_long", { max: 100 })),
          liabilityAccount: z
            .string()
            .max(100, t("systemSettings.errors.too_long", { max: 100 })),
          isActive: z.boolean(),
        })
        .superRefine((v, ctx) => {
          if (v.eligibility === "PENSION_SCHEME" && !v.pensionScheme)
            ctx.addIssue({
              code: "custom",
              path: ["pensionScheme"],
              message: t("validation.required"),
            })
        }),
    [t]
  )
  type Input = z.input<typeof schema>
  type Output = z.output<typeof schema>
  const used = Boolean(
    component &&
    component.rateCount + component.itemCount + component.allowanceCount > 0
  )
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: component?.code ?? "",
      name: component?.name ?? "",
      kind: component?.kind ?? "EARNING",
      isStatutory: component?.isStatutory ?? false,
      taxable: component?.taxable ?? true,
      pensionable: component?.pensionable ?? false,
      wcfApplicable: component?.wcfApplicable ?? true,
      sdlApplicable: component?.sdlApplicable ?? true,
      taxDeductible: component?.taxDeductible ?? false,
      eligibility: component?.eligibility ?? "ALL",
      pensionScheme: component?.pensionScheme ?? "",
      calcOrder: component?.calcOrder ?? 100,
      authority: component?.authority ?? "",
      description: component?.description ?? "",
      expenseAccount: component?.expenseAccount ?? "",
      liabilityAccount: component?.liabilityAccount ?? "",
      isActive: component?.isActive ?? true,
    },
  })
  const { control } = form
  const kind = useWatch({ control, name: "kind" })
  const statutoryChoice = useWatch({ control, name: "isStatutory" })
  const eligibility = useWatch({ control, name: "eligibility" })
  const earning = kind === "EARNING" || kind === "BENEFIT"
  const statutory =
    kind === "EMPLOYER_CONTRIBUTION" ||
    (kind === "DEDUCTION" && statutoryChoice)

  async function submit(values: Output) {
    const input = {
      name: values.name,
      kind: values.kind,
      isStatutory: statutory,
      taxable: earning && values.taxable,
      pensionable: earning && values.pensionable,
      wcfApplicable: earning && values.wcfApplicable,
      sdlApplicable: earning && values.sdlApplicable,
      taxDeductible:
        statutory && values.kind === "DEDUCTION" && values.taxDeductible,
      eligibility: statutory ? values.eligibility : ("ALL" as const),
      pensionScheme:
        statutory && values.eligibility === "PENSION_SCHEME"
          ? values.pensionScheme
          : null,
      calcOrder: values.calcOrder,
      authority: values.authority.trim() || null,
      description: values.description.trim() || null,
      expenseAccount:
        values.kind === "DEDUCTION"
          ? null
          : values.expenseAccount.trim() || null,
      liabilityAccount:
        values.kind === "EARNING" || values.kind === "BENEFIT"
          ? null
          : values.liabilityAccount.trim() || null,
    }
    try {
      toast.success(
        component
          ? await updatePayComponent({
              uniqueId: component.uniqueId,
              ...input,
              isActive: values.isActive,
            })
          : await createPayComponent(input)
      )
      onClose()
      onSaved()
    } catch (err) {
      showSaveError(form, err, COMPONENT_FIELDS)
    }
  }

  return (
    <FormDialog
      title={
        component ? t("payroll.components.edit") : t("payroll.components.add")
      }
      description={t("payroll.components.dialog_text")}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
      wide
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <TextField
          control={control}
          name="code"
          label={t("organisation.fields.code")}
          readOnly
          disabled
          placeholder={t("organisation.code_generated")}
        />
        <TextField
          control={control}
          name="name"
          label={t("organisation.fields.name")}
          placeholder={t("payroll.components.name_placeholder")}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <ComboboxField
          control={control}
          name="kind"
          label={t("payroll.fields.kind")}
          disabled={used}
          options={COMPONENT_KINDS.map((value) => ({
            value,
            label: t(`payroll.kinds.${value}`),
          }))}
        />
        <TextField
          control={control}
          name="authority"
          label={t("payroll.fields.authority")}
          placeholder={t("payroll.components.authority_placeholder")}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {t(`payroll.kind_help.${kind}`)}
        {used && ` ${t("payroll.components.kind_fixed")}`}
      </p>

      {kind === "DEDUCTION" && !used && (
        <SwitchField
          control={control}
          name="isStatutory"
          label={t("payroll.fields.isStatutory")}
          description={t("payroll.components.statutory_text")}
        />
      )}

      {earning && (
        <div className="grid gap-x-6 gap-y-2 rounded-md border p-3 sm:grid-cols-2">
          <p className="text-sm font-medium sm:col-span-2">
            {t("payroll.components.counts_in")}
          </p>
          <SwitchField
            control={control}
            name="taxable"
            label={t("payroll.fields.taxable")}
          />
          <SwitchField
            control={control}
            name="pensionable"
            label={t("payroll.fields.pensionable")}
          />
          <SwitchField
            control={control}
            name="wcfApplicable"
            label={t("payroll.fields.wcfApplicable")}
          />
          <SwitchField
            control={control}
            name="sdlApplicable"
            label={t("payroll.fields.sdlApplicable")}
          />
        </div>
      )}

      {statutory && (
        <div className="grid gap-4 sm:grid-cols-2">
          <ComboboxField
            control={control}
            name="eligibility"
            label={t("payroll.fields.eligibility")}
            options={ELIGIBILITIES.map((value) => ({
              value,
              label: t(`payroll.eligibility.${value}`),
            }))}
          />
          {eligibility === "PENSION_SCHEME" && (
            <ComboboxField
              control={control}
              name="pensionScheme"
              label={t("payroll.fields.pensionScheme")}
              options={PENSION_SCHEMES.map((value) => ({
                value,
                label: t(`employees.values.${value}`, { defaultValue: value }),
              }))}
            />
          )}
        </div>
      )}
      {statutory && kind === "DEDUCTION" && (
        <SwitchField
          control={control}
          name="taxDeductible"
          label={t("payroll.fields.taxDeductible")}
          description={t("payroll.components.tax_deductible_text")}
        />
      )}
      <div className="space-y-1">
        <TextField
          control={control}
          name="calcOrder"
          label={t("payroll.fields.calcOrder")}
          type="number"
          min={1}
          max={1000}
        />
        <p className="text-sm text-muted-foreground">
          {t("payroll.components.calc_order_text")}
        </p>
      </div>
      <div className="space-y-1">
        <div className="grid gap-4 sm:grid-cols-2">
          {kind !== "DEDUCTION" && (
            <TextField
              control={control}
              name="expenseAccount"
              label={t("payroll.fields.expenseAccount")}
              placeholder={t("payroll.components.account_default")}
            />
          )}
          {!earning && (
            <TextField
              control={control}
              name="liabilityAccount"
              label={t("payroll.fields.liabilityAccount")}
              placeholder={t("payroll.components.account_default")}
            />
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {t(
            kind === "BENEFIT"
              ? "payroll.components.accounts_benefit"
              : "payroll.components.accounts_text"
          )}
        </p>
      </div>
      <TextareaField
        control={control}
        name="description"
        label={t("organisation.fields.description")}
      />
      {component && (
        <SwitchField
          control={control}
          name="isActive"
          label={t("organisation.fields.active")}
          description={t("payroll.components.active_text")}
        />
      )}
    </FormDialog>
  )
}

/** The usual Mainland statutory components, added as drafts. */
export function TemplatesDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const appliesTo = useAppliesTo()
  const [templates, setTemplates] = useState<PayComponentTemplate[] | null>(
    null
  )
  const [effectiveFrom, setEffectiveFrom] = useState(
    todayIso().slice(0, 8) + "01"
  )
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    fetchPayComponentTemplates()
      .then((list) => live && setTemplates(list))
      .catch((err) =>
        toast.error(err instanceof Error ? err.message : t("general_error"))
      )
    return () => {
      live = false
    }
  }, [t])

  async function add(template: PayComponentTemplate) {
    if (!DATE_PATTERN.test(effectiveFrom)) {
      toast.error(t("organisation.errors.date"))
      return
    }
    setBusy(template.key)
    try {
      toast.success(
        await addPayComponentFromTemplate(template.key, effectiveFrom)
      )
      setTemplates(
        (list) =>
          list?.map((x) =>
            x.key === template.key ? { ...x, alreadyAdded: true } : x
          ) ?? null
      )
      onSaved()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(null)
    }
  }

  const figures = (tpl: PayComponentTemplate) =>
    tpl.method === "BANDS"
      ? tpl.bands.map((b) => percent(b.rate)).join(" / ")
      : [
          tpl.employeeRate != null &&
            t("payroll.rates.employee_part", {
              value: percent(tpl.employeeRate),
            }),
          tpl.employerRate != null &&
            t("payroll.rates.employer_part", {
              value: percent(tpl.employerRate),
            }),
        ]
          .filter(Boolean)
          .join(" + ")

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>{t("payroll.templates.title")}</DialogTitle>
          <DialogDescription>{t("payroll.templates.text")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label htmlFor="template-from" className="text-sm font-medium">
              {t("payroll.fields.effectiveFrom")}
            </label>
            <Input
              id="template-from"
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="w-44"
            />
          </div>
          <p className="max-w-xl text-sm text-muted-foreground">
            {t("payroll.templates.check")}
          </p>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("organisation.fields.name")}</TableHead>
                <TableHead>{t("payroll.fields.kind")}</TableHead>
                <TableHead>{t("payroll.fields.eligibility")}</TableHead>
                <TableHead>{t("payroll.templates.figures")}</TableHead>
                <TableHead>{t("payroll.templates.source")}</TableHead>
                <TableHead className="text-right">
                  {t("rbac.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {templates === null ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    {t("actions.loading", { defaultValue: "…" })}
                  </TableCell>
                </TableRow>
              ) : (
                templates.map((tpl) => (
                  <TableRow key={tpl.key}>
                    <TableCell className="min-w-64 whitespace-normal">
                      <div className="font-medium">{tpl.name}</div>
                      <div className="max-w-xs text-xs text-muted-foreground">
                        {tpl.description}
                      </div>
                    </TableCell>
                    <TableCell>
                      <KindBadge kind={tpl.kind} />
                    </TableCell>
                    <TableCell className="text-sm">{appliesTo(tpl)}</TableCell>
                    <TableCell className="text-sm whitespace-nowrap tabular-nums">
                      {figures(tpl)}
                      <div className="text-xs text-muted-foreground">
                        {t(`payroll.bases_of.${tpl.base}`)}
                        {tpl.minHeadcount != null &&
                          ` · ${t("payroll.rates.min_headcount_short", { count: tpl.minHeadcount })}`}
                      </div>
                    </TableCell>
                    <TableCell className="min-w-48 text-xs whitespace-normal text-muted-foreground">
                      {tpl.suggestedSource}
                    </TableCell>
                    <TableCell className="text-right">
                      {tpl.alreadyAdded ? (
                        <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                          <CheckIcon className="size-4" />
                          {t("payroll.templates.added")}
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => add(tpl)}
                        >
                          <PlusIcon />
                          {t("payroll.templates.add")}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  )
}

const RATE_FIELDS = [
  "effectiveFrom",
  "method",
  "base",
  "employeeRate",
  "employerRate",
  "employeeAmount",
  "employerAmount",
  "minimumAmount",
  "maximumAmount",
  "minHeadcount",
  "bands",
  "sourceReference",
  "note",
] as const

/** Adds or edits a draft rate version of a statutory component. */
export function RateDialog({
  component,
  rate,
  onClose,
  onSaved,
}: {
  component: PayComponent
  rate?: PayRate
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const employerOnly = component.kind === "EMPLOYER_CONTRIBUTION"
  const schema = useMemo(() => {
    const optional = (pattern: RegExp, message: string) =>
      z
        .string()
        .trim()
        .refine((v) => v === "" || pattern.test(v), message)
    const money = optional(MONEY, t("salaryScales.errors.money"))
    const pct = optional(PERCENT, t("payroll.errors.percent"))
    return z
      .object({
        effectiveFrom: z
          .string()
          .regex(DATE_PATTERN, t("organisation.errors.date")),
        method: z.enum(RATE_METHODS),
        base: z.enum(PAY_BASES),
        employeeRate: pct,
        employerRate: pct,
        employeeAmount: money,
        employerAmount: money,
        minimumAmount: money,
        maximumAmount: money,
        minHeadcount: z
          .string()
          .trim()
          .refine(
            (v) => v === "" || /^\d{1,7}$/.test(v),
            t("systemSettings.errors.whole_number")
          ),
        bands: z.array(
          z.object({
            lowerBound: z
              .string()
              .trim()
              .regex(MONEY, t("salaryScales.errors.money")),
            rate: z.string().trim().regex(PERCENT, t("payroll.errors.percent")),
          })
        ),
        sourceReference: z
          .string()
          .max(500, t("systemSettings.errors.too_long", { max: 500 })),
        note: z
          .string()
          .max(2000, t("systemSettings.errors.too_long", { max: 2000 })),
      })
      .superRefine((v, ctx) => {
        const issue = (path: string, message: string) =>
          ctx.addIssue({ code: "custom", path: [path], message })
        if (v.method === "PERCENTAGE" && !v.employeeRate && !v.employerRate)
          issue(
            employerOnly ? "employerRate" : "employeeRate",
            t("payroll.errors.rate_required")
          )
        if (v.method === "FIXED" && !v.employeeAmount && !v.employerAmount)
          issue(
            employerOnly ? "employerAmount" : "employeeAmount",
            t("payroll.errors.amount_required")
          )
        if (v.method === "BANDS") {
          if (v.bands.length === 0)
            issue("bands", t("payroll.errors.bands_required"))
          const lows = v.bands.map((b) => Number(b.lowerBound))
          if (lows.some((l, i) => i > 0 && l <= lows[i - 1]))
            issue("bands", t("payroll.errors.bands_ascending"))
        }
        if (
          v.minimumAmount &&
          v.maximumAmount &&
          Number(v.maximumAmount) < Number(v.minimumAmount)
        )
          issue("maximumAmount", t("salaryScales.errors.max_below_min"))
      })
  }, [t, employerOnly])
  type Input = z.input<typeof schema>
  type Output = z.output<typeof schema>
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: {
      effectiveFrom: rate?.effectiveFrom ?? "",
      method: rate?.method ?? "PERCENTAGE",
      base: rate?.base ?? (employerOnly ? "GROSS" : "BASIC"),
      employeeRate: rate?.employeeRate ?? "",
      employerRate: rate?.employerRate ?? "",
      employeeAmount: rate?.employeeAmount ?? "",
      employerAmount: rate?.employerAmount ?? "",
      minimumAmount: rate?.minimumAmount ?? "",
      maximumAmount: rate?.maximumAmount ?? "",
      minHeadcount: rate?.minHeadcount != null ? String(rate.minHeadcount) : "",
      bands: rate?.bands.length
        ? rate.bands.map((b) => ({ lowerBound: b.lowerBound, rate: b.rate }))
        : [{ lowerBound: "0", rate: "0" }],
      sourceReference: rate?.sourceReference ?? "",
      note: rate?.note ?? "",
    },
  })
  const { control } = form
  const bands = useFieldArray({ control, name: "bands" })
  const method = useWatch({ control, name: "method" })
  const bandValues = useWatch({ control, name: "bands" })
  const orNull = (v: string) => (v.trim() === "" ? null : v.trim())

  async function submit(values: Output) {
    const input = {
      effectiveFrom: values.effectiveFrom,
      method: values.method,
      base: values.base,
      employeeRate: employerOnly ? null : orNull(values.employeeRate),
      employerRate: orNull(values.employerRate),
      employeeAmount: employerOnly ? null : orNull(values.employeeAmount),
      employerAmount: orNull(values.employerAmount),
      minimumAmount: orNull(values.minimumAmount),
      maximumAmount: orNull(values.maximumAmount),
      minHeadcount: values.minHeadcount ? Number(values.minHeadcount) : null,
      bands: values.method === "BANDS" ? values.bands : null,
      sourceReference: orNull(values.sourceReference),
      note: orNull(values.note),
    }
    try {
      toast.success(
        rate
          ? await updatePayRate(rate.uniqueId, input)
          : await createPayRate(component.uniqueId, input)
      )
      onClose()
      onSaved()
    } catch (err) {
      showSaveError(form, err, RATE_FIELDS)
    }
  }

  const methods = RATE_METHODS.filter((m) => !(employerOnly && m === "BANDS"))
  const bandsError = form.formState.errors.bands
  return (
    <FormDialog
      title={rate ? t("payroll.rates.edit") : t("payroll.rates.add")}
      description={t("payroll.rates.dialog_text", { name: component.name })}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
      wide
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          control={control}
          name="effectiveFrom"
          label={t("payroll.fields.effectiveFrom")}
          type="date"
        />
        <ComboboxField
          control={control}
          name="method"
          label={t("payroll.fields.method")}
          options={methods.map((value) => ({
            value,
            label: t(`payroll.methods.${value}`),
          }))}
        />
        <ComboboxField
          control={control}
          name="base"
          label={t("payroll.fields.base")}
          options={PAY_BASES.filter(
            (b) => !(component.taxDeductible && b === "TAXABLE")
          ).map((value) => ({
            value,
            label: t(`payroll.bases.${value}`),
          }))}
        />
      </div>

      {method === "PERCENTAGE" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {!employerOnly && (
            <TextField
              control={control}
              name="employeeRate"
              label={t("payroll.fields.employeeRate")}
              inputMode="decimal"
            />
          )}
          <TextField
            control={control}
            name="employerRate"
            label={t("payroll.fields.employerRate")}
            inputMode="decimal"
          />
        </div>
      )}
      {method === "FIXED" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {!employerOnly && (
            <TextField
              control={control}
              name="employeeAmount"
              label={t("payroll.fields.employeeAmount")}
              inputMode="decimal"
            />
          )}
          <TextField
            control={control}
            name="employerAmount"
            label={t("payroll.fields.employerAmount")}
            inputMode="decimal"
          />
        </div>
      )}
      {method === "BANDS" && (
        <Field data-invalid={Boolean(bandsError) || undefined}>
          <FieldLabel>{t("payroll.fields.bands")}</FieldLabel>
          <p className="text-sm text-muted-foreground">
            {t("payroll.rates.bands_text")}
          </p>
          <div className="rounded-md border p-3">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("payroll.rates.band_from")}</TableHead>
                  <TableHead>{t("payroll.rates.band_to")}</TableHead>
                  <TableHead className="w-32">
                    {t("payroll.rates.band_rate")}
                  </TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {bands.fields.map((item, index) => (
                  <TableRow key={item.id} className="hover:bg-transparent">
                    <TableCell>
                      <Input
                        inputMode="decimal"
                        aria-label={t("payroll.rates.band_from")}
                        aria-invalid={
                          Boolean(bandsError?.[index]?.lowerBound) || undefined
                        }
                        {...form.register(`bands.${index}.lowerBound`)}
                      />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground tabular-nums">
                      {bandValues?.[index + 1]?.lowerBound ||
                        t("payroll.rates.band_above")}
                    </TableCell>
                    <TableCell>
                      <Input
                        inputMode="decimal"
                        aria-label={t("payroll.rates.band_rate")}
                        aria-invalid={
                          Boolean(bandsError?.[index]?.rate) || undefined
                        }
                        {...form.register(`bands.${index}.rate`)}
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("payroll.rates.remove_band")}
                        disabled={bands.fields.length === 1}
                        onClick={() => bands.remove(index)}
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
              disabled={bands.fields.length >= 20}
              onClick={() => bands.append({ lowerBound: "", rate: "" })}
            >
              <PlusIcon />
              {t("payroll.rates.add_band")}
            </Button>
          </div>
          <FieldError
            errors={[
              bandsError?.root ??
                (bandsError?.message ? bandsError : undefined) ??
                bandsError?.find?.((b) => b?.lowerBound)?.lowerBound ??
                bandsError?.find?.((b) => b?.rate)?.rate,
            ]}
          />
        </Field>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          control={control}
          name="minimumAmount"
          label={t("payroll.fields.minimumAmount")}
          inputMode="decimal"
        />
        <TextField
          control={control}
          name="maximumAmount"
          label={t("payroll.fields.maximumAmount")}
          inputMode="decimal"
        />
        <TextField
          control={control}
          name="minHeadcount"
          label={t("payroll.fields.minHeadcount")}
          inputMode="numeric"
        />
      </div>
      <div className="space-y-1">
        <TextField
          control={control}
          name="sourceReference"
          label={t("payroll.fields.sourceReference")}
          placeholder={t("payroll.rates.source_placeholder")}
        />
        <p className="text-sm text-muted-foreground">
          {t("payroll.rates.source_text")}
        </p>
      </div>
      <TextareaField
        control={control}
        name="note"
        label={t("payroll.fields.note")}
      />
    </FormDialog>
  )
}
