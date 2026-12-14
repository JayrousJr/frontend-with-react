import { useMemo } from "react"
import { useNavigate } from "react-router"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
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
import { showSaveError } from "@/lib/form-errors"
import { getDisplaySettings } from "@/lib/format"
import type { Paginated } from "@/services/organisation"
import {
  PAY_FREQUENCIES,
  SCALE_KINDS,
  createSalaryScale,
  deleteSalaryScale,
  updateSalaryScale,
  type SalaryScale,
} from "@/services/salary-scales"
import type { OrganisationActions } from "./organisation"
import { ActiveBadge, PagedListCard, RowActions } from "./reference-tabs"
import { salaryScalePath } from "./utils"

export function SalaryScalesTab({
  page,
  actions,
  onAdd,
  onEdit,
}: {
  page: Paginated<SalaryScale>
  actions: OrganisationActions
  onAdd: () => void
  onEdit: (scale: SalaryScale) => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const columns: ColumnDef<SalaryScale>[] = [
    {
      accessorKey: "code",
      header: t("organisation.fields.code"),
      cell: ({ row }) => (
        <span className="font-medium">{row.original.code}</span>
      ),
    },
    {
      id: "name",
      header: t("organisation.fields.name"),
      cell: ({ row }) => (
        <div>
          <div>{row.original.name}</div>
          {row.original.reference && (
            <div className="max-w-md truncate text-xs text-muted-foreground">
              {row.original.reference}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "kind",
      header: t("salaryScales.fields.kind"),
      cell: ({ row }) => t(`salaryScales.kinds.${row.original.kind}`),
    },
    {
      id: "currency",
      header: t("salaryScales.fields.currency"),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.currency} ·{" "}
          {t(`contracts.per.${row.original.payFrequency}`)}
        </span>
      ),
    },
    {
      id: "grades",
      header: () => (
        <div className="text-right">{t("salaryScales.fields.grades")}</div>
      ),
      cell: ({ row }) => (
        <div className="text-right tabular-nums">{row.original.gradeCount}</div>
      ),
    },
    {
      id: "usage",
      header: () => (
        <div className="text-right">{t("salaryScales.fields.used_by")}</div>
      ),
      cell: ({ row }) => (
        <div className="text-right text-sm text-muted-foreground tabular-nums">
          {t("salaryScales.usage", {
            contracts: row.original.contractCount,
            positions: row.original.positionCount,
          })}
        </div>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => <ActiveBadge active={row.original.isActive} />,
    },
    {
      id: "actions",
      header: () => <div className="text-right">{t("rbac.actions")}</div>,
      cell: ({ row }) => {
        const scale = row.original
        return (
          <div onClick={(e) => e.stopPropagation()}>
            <RowActions
              canManage={actions.canManage}
              editLabel={t("salaryScales.edit")}
              onHistory={
                actions.canAudit
                  ? () =>
                      actions.showHistory(
                        "SalaryScale",
                        scale.uniqueId,
                        scale.name
                      )
                  : undefined
              }
              onEdit={() => onEdit(scale)}
              onDelete={() =>
                actions.confirmDelete(
                  t("salaryScales.delete_title", { name: scale.name }),
                  t("salaryScales.delete_text"),
                  () => deleteSalaryScale(scale.uniqueId)
                )
              }
            />
          </div>
        )
      },
    },
  ]
  return (
    <PagedListCard
      title={t("organisation.tabs.salary_scales")}
      description={t("salaryScales.text")}
      addLabel={t("salaryScales.add")}
      searchLabel={t("salaryScales.search")}
      page={page}
      columns={columns}
      actions={actions}
      onAdd={onAdd}
      onRowClick={(scale) => navigate(salaryScalePath(scale.uniqueId))}
    />
  )
}

const SCALE_FIELDS = [
  "name",
  "kind",
  "currency",
  "payFrequency",
  "reference",
  "effectiveFrom",
  "description",
] as const

/** Adds or edits a scale. The kind and currency are fixed once it has grades. */
export function SalaryScaleDialog({
  scale,
  onClose,
  onSaved,
}: {
  scale?: SalaryScale
  onClose: () => void
  onSaved: () => void | Promise<void>
}) {
  const { t } = useTranslation()
  const schema = useMemo(
    () =>
      z.object({
        code: z.string(),
        name: z
          .string()
          .trim()
          .min(1, t("validation.required"))
          .max(200, t("systemSettings.errors.too_long", { max: 200 })),
        kind: z.enum(SCALE_KINDS),
        currency: z
          .string()
          .trim()
          .regex(/^[A-Za-z]{3}$/, t("salaryScales.errors.currency")),
        payFrequency: z.enum(PAY_FREQUENCIES),
        reference: z
          .string()
          .max(200, t("systemSettings.errors.too_long", { max: 200 })),
        effectiveFrom: z
          .string()
          .refine(
            (v) => v === "" || DATE_PATTERN.test(v),
            t("organisation.errors.date")
          ),
        description: z
          .string()
          .max(2000, t("systemSettings.errors.too_long", { max: 2000 })),
        isActive: z.boolean(),
      }),
    [t]
  )
  type Input = z.input<typeof schema>
  type Output = z.output<typeof schema>
  const fixed = Boolean(scale && scale.gradeCount > 0)
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: scale?.code ?? "",
      name: scale?.name ?? "",
      kind: scale?.kind ?? "STEPPED",
      currency: scale?.currency ?? getDisplaySettings().currency,
      payFrequency: scale?.payFrequency ?? "MONTHLY",
      reference: scale?.reference ?? "",
      effectiveFrom: scale?.effectiveFrom ?? "",
      description: scale?.description ?? "",
      isActive: scale?.isActive ?? true,
    },
  })

  async function submit(values: Output) {
    const common = {
      name: values.name,
      payFrequency: values.payFrequency,
      reference: values.reference.trim() || null,
      effectiveFrom: values.effectiveFrom || null,
      description: values.description.trim() || null,
    }
    try {
      if (scale) {
        toast.success(
          await updateSalaryScale({
            uniqueId: scale.uniqueId,
            ...common,
            ...(fixed
              ? {}
              : { kind: values.kind, currency: values.currency.toUpperCase() }),
            isActive: values.isActive,
          })
        )
      } else {
        toast.success(
          await createSalaryScale({
            ...common,
            kind: values.kind,
            currency: values.currency.toUpperCase(),
          })
        )
      }
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, SCALE_FIELDS)
    }
  }

  const { control } = form
  const kind = useWatch({ control, name: "kind" })
  return (
    <FormDialog
      title={scale ? t("salaryScales.edit") : t("salaryScales.add")}
      description={t("salaryScales.dialog_text")}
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
          placeholder={t("salaryScales.name_placeholder")}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <ComboboxField
          control={control}
          name="kind"
          label={t("salaryScales.fields.kind")}
          disabled={fixed}
          options={SCALE_KINDS.map((value) => ({
            value,
            label: t(`salaryScales.kinds.${value}`),
          }))}
        />
        <TextField
          control={control}
          name="currency"
          label={t("salaryScales.fields.currency")}
          maxLength={3}
          disabled={fixed}
        />
        <ComboboxField
          control={control}
          name="payFrequency"
          label={t("salaryScales.fields.pay_frequency")}
          options={PAY_FREQUENCIES.map((value) => ({
            value,
            label: t(`contracts.frequencies.${value}`),
          }))}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {t(`salaryScales.kind_help.${kind}`)}
        {fixed && ` ${t("salaryScales.kind_fixed")}`}
      </p>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <TextField
          control={control}
          name="reference"
          label={t("salaryScales.fields.reference")}
          placeholder={t("salaryScales.reference_placeholder")}
        />
        <TextField
          control={control}
          name="effectiveFrom"
          label={t("salaryScales.fields.effective_from")}
          type="date"
        />
      </div>
      <TextareaField
        control={control}
        name="description"
        label={t("organisation.fields.description")}
      />
      {scale && (
        <SwitchField
          control={control}
          name="isActive"
          label={t("organisation.fields.active")}
          description={t("salaryScales.active_text")}
        />
      )}
    </FormDialog>
  )
}
