import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { toast } from "sonner"
import { z } from "zod"

import { ComboboxField } from "@/components/form/combobox-field"
import {
  FormDialog,
  SwitchField,
  TextareaField,
} from "@/components/form/form-kit"
import {
  DATE_PATTERN,
  NONE,
  fromNone,
  refOptions,
  withCurrent,
} from "@/components/form/refs"
import { TextField } from "@/components/form/text-field"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { showSaveError } from "@/lib/form-errors"
import { todayIso } from "@/lib/format"
import {
  createCostCentre,
  createOrgUnit,
  createOrgUnitType,
  createPosition,
  updateCostCentre,
  updateOrgUnit,
  updateOrgUnitType,
  updatePosition,
  type CostCentre,
  type NamedRef,
  type OrgUnit,
  type OrgUnitType,
  type OrganisationOptions,
  type Position,
} from "@/services/organisation"
import { gradeLabel, type SalaryGradeRef } from "@/services/salary-scales"

function fields(t: TFunction) {
  return {
    // Shown only; the server generates codes.
    code: z.string(),
    name: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .max(200, t("systemSettings.errors.too_long", { max: 200 })),
    description: z
      .string()
      .max(2000, t("systemSettings.errors.too_long", { max: 2000 })),
    date: z.string().regex(DATE_PATTERN, t("organisation.errors.date")),
    whole: (min: number, max: number) =>
      z.coerce
        .number<string | number>()
        .int(t("systemSettings.errors.whole_number"))
        .min(min, t("systemSettings.errors.between", { min, max }))
        .max(max, t("systemSettings.errors.between", { min, max })),
  }
}

type Saved = () => void | Promise<void>

// Units

const UNIT_FIELDS = [
  "code",
  "name",
  "description",
  "typeUniqueId",
  "parentUniqueId",
  "costCentreUniqueId",
  "effectiveFrom",
] as const

export function UnitDialog({
  unit,
  parent,
  options,
  onClose,
  onSaved,
}: {
  /** Set to edit; leave out to add */
  unit?: OrgUnit
  /** Where a new unit goes */
  parent?: NamedRef | null
  options: OrganisationOptions
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const schema = useMemo(() => {
    const f = fields(t)
    return z.object({
      code: f.code,
      name: f.name,
      description: f.description,
      typeUniqueId: z.string().min(1, t("validation.required")),
      parentUniqueId: z.string(),
      costCentreUniqueId: z.string(),
      effectiveFrom: f.date,
    })
  }, [t])
  type Input = z.input<typeof schema>
  type Output = z.output<typeof schema>

  const initial: Input = {
    code: unit?.code ?? "",
    name: unit?.name ?? "",
    description: unit?.description ?? "",
    typeUniqueId: unit?.type.uniqueId ?? "",
    parentUniqueId: (unit ? unit.parent?.uniqueId : parent?.uniqueId) ?? NONE,
    costCentreUniqueId: unit?.costCentre?.uniqueId ?? NONE,
    effectiveFrom: unit?.effectiveFrom ?? todayIso(),
  }
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: initial,
  })

  const types = options.types
    .filter((type) => type.isActive || type.uniqueId === initial.typeUniqueId)
    .map((type) => ({
      value: type.uniqueId,
      label: `${type.level}. ${type.name}`,
    }))

  async function submit(values: Output) {
    try {
      const description = values.description.trim() || null
      if (unit) {
        // Only what changed, so an untouched parent or cost centre that has
        // since closed does not block an unrelated edit.
        const changes: Parameters<typeof updateOrgUnit>[0] = {
          uniqueId: unit.uniqueId,
        }
        if (values.name !== initial.name) changes.name = values.name
        if (description !== unit.description) changes.description = description
        if (values.typeUniqueId !== initial.typeUniqueId)
          changes.typeUniqueId = values.typeUniqueId
        if (values.parentUniqueId !== initial.parentUniqueId)
          changes.parentUniqueId = fromNone(values.parentUniqueId)
        if (values.costCentreUniqueId !== initial.costCentreUniqueId)
          changes.costCentreUniqueId = fromNone(values.costCentreUniqueId)
        if (values.effectiveFrom !== initial.effectiveFrom)
          changes.effectiveFrom = values.effectiveFrom
        toast.success(await updateOrgUnit(changes))
      } else {
        toast.success(
          await createOrgUnit({
            name: values.name,
            description,
            typeUniqueId: values.typeUniqueId,
            parentUniqueId: fromNone(values.parentUniqueId),
            costCentreUniqueId: fromNone(values.costCentreUniqueId),
            effectiveFrom: values.effectiveFrom,
          })
        )
      }
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, UNIT_FIELDS)
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={unit ? t("organisation.unit.edit") : t("organisation.unit.add")}
      description={t("organisation.unit.dialog_text")}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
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
        />
      </div>
      <ComboboxField
        control={control}
        name="typeUniqueId"
        label={t("organisation.fields.level")}
        options={types}
        searchable={false}
      />
      <ComboboxField
        control={control}
        name="parentUniqueId"
        label={t("organisation.fields.parent")}
        options={refOptions(
          withCurrent(options.units, unit ? unit.parent : parent),
          t("organisation.none_top_level"),
          unit?.uniqueId
        )}
      />
      <ComboboxField
        control={control}
        name="costCentreUniqueId"
        label={t("organisation.fields.cost_centre")}
        options={refOptions(
          withCurrent(options.costCentres, unit?.costCentre),
          t("organisation.none")
        )}
      />
      <TextField
        control={control}
        name="effectiveFrom"
        label={t("organisation.fields.effective_from")}
        type="date"
      />
      <TextareaField
        control={control}
        name="description"
        label={t("organisation.fields.description")}
      />
    </FormDialog>
  )
}

// Positions

const POSITION_FIELDS = [
  "code",
  "title",
  "description",
  "orgUnitUniqueId",
  "reportsToUniqueId",
  "costCentreUniqueId",
  "cadreUniqueId",
  "salaryGradeUniqueId",
  "approvedHeadcount",
  "effectiveFrom",
] as const

export function PositionDialog({
  position,
  unit,
  options,
  onClose,
  onSaved,
}: {
  position?: Position
  /** Where a new position goes */
  unit?: NamedRef | null
  options: OrganisationOptions
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const schema = useMemo(() => {
    const f = fields(t)
    return z.object({
      code: f.code,
      title: f.name,
      description: f.description,
      orgUnitUniqueId: z.string().min(1, t("validation.required")),
      reportsToUniqueId: z.string(),
      costCentreUniqueId: z.string(),
      cadreUniqueId: z.string(),
      salaryGradeUniqueId: z.string(),
      approvedHeadcount: f.whole(0, 10000),
      effectiveFrom: f.date,
    })
  }, [t])
  type Input = z.input<typeof schema>
  type Output = z.output<typeof schema>

  const initial: Input = {
    code: position?.code ?? "",
    title: position?.title ?? "",
    description: position?.description ?? "",
    orgUnitUniqueId: position?.orgUnit.uniqueId ?? unit?.uniqueId ?? "",
    reportsToUniqueId: position?.reportsTo?.uniqueId ?? NONE,
    costCentreUniqueId: position?.costCentre?.uniqueId ?? NONE,
    cadreUniqueId: position?.cadre?.uniqueId ?? NONE,
    salaryGradeUniqueId: position?.salaryGrade?.uniqueId ?? NONE,
    approvedHeadcount: position?.approvedHeadcount ?? 1,
    effectiveFrom: position?.effectiveFrom ?? todayIso(),
  }
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: initial,
  })

  async function submit(values: Output) {
    try {
      const description = values.description.trim() || null
      if (position) {
        const changes: Parameters<typeof updatePosition>[0] = {
          uniqueId: position.uniqueId,
        }
        if (values.title !== initial.title) changes.title = values.title
        if (description !== position.description)
          changes.description = description
        if (values.orgUnitUniqueId !== initial.orgUnitUniqueId)
          changes.orgUnitUniqueId = values.orgUnitUniqueId
        if (values.reportsToUniqueId !== initial.reportsToUniqueId)
          changes.reportsToUniqueId = fromNone(values.reportsToUniqueId)
        if (values.costCentreUniqueId !== initial.costCentreUniqueId)
          changes.costCentreUniqueId = fromNone(values.costCentreUniqueId)
        if (values.cadreUniqueId !== initial.cadreUniqueId)
          changes.cadreUniqueId = fromNone(values.cadreUniqueId)
        if (values.salaryGradeUniqueId !== initial.salaryGradeUniqueId)
          changes.salaryGradeUniqueId = fromNone(values.salaryGradeUniqueId)
        if (values.approvedHeadcount !== position.approvedHeadcount)
          changes.approvedHeadcount = values.approvedHeadcount
        if (values.effectiveFrom !== initial.effectiveFrom)
          changes.effectiveFrom = values.effectiveFrom
        toast.success(await updatePosition(changes))
      } else {
        toast.success(
          await createPosition({
            title: values.title,
            description,
            orgUnitUniqueId: values.orgUnitUniqueId,
            reportsToUniqueId: fromNone(values.reportsToUniqueId),
            costCentreUniqueId: fromNone(values.costCentreUniqueId),
            cadreUniqueId: fromNone(values.cadreUniqueId),
            salaryGradeUniqueId: fromNone(values.salaryGradeUniqueId),
            approvedHeadcount: values.approvedHeadcount,
            effectiveFrom: values.effectiveFrom,
          })
        )
      }
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, POSITION_FIELDS)
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={
        position
          ? t("organisation.position.edit")
          : t("organisation.position.add")
      }
      description={t("organisation.position.dialog_text")}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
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
          name="title"
          label={t("organisation.fields.title")}
        />
      </div>
      <ComboboxField
        control={control}
        name="orgUnitUniqueId"
        label={t("organisation.fields.unit")}
        options={refOptions(withCurrent(options.units, position?.orgUnit))}
      />
      <ComboboxField
        control={control}
        name="reportsToUniqueId"
        label={t("organisation.fields.reports_to")}
        options={refOptions(
          withCurrent(options.positions, position?.reportsTo),
          t("organisation.none"),
          position?.uniqueId
        )}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="approvedHeadcount"
          label={t("organisation.fields.approved_headcount")}
          type="number"
          min={0}
          max={10000}
        />
        <TextField
          control={control}
          name="effectiveFrom"
          label={t("organisation.fields.effective_from")}
          type="date"
        />
      </div>
      <ComboboxField
        control={control}
        name="costCentreUniqueId"
        label={t("organisation.fields.cost_centre")}
        options={refOptions(
          withCurrent(options.costCentres, position?.costCentre),
          t("organisation.none")
        )}
      />
      {(options.cadres.length > 0 || position?.cadre) && (
        <ComboboxField
          control={control}
          name="cadreUniqueId"
          label={t("organisation.fields.cadre")}
          options={refOptions(
            withCurrent(options.cadres, position?.cadre),
            t("organisation.none")
          )}
        />
      )}
      {(options.grades.length > 0 || position?.salaryGrade) && (
        <ComboboxField
          control={control}
          name="salaryGradeUniqueId"
          label={t("organisation.fields.salary_grade")}
          options={[
            { value: NONE, label: t("organisation.none") },
            ...withGrade(options.grades, position?.salaryGrade).map((g) => ({
              value: g.uniqueId,
              label: gradeLabel(g),
            })),
          ]}
        />
      )}
      <TextareaField
        control={control}
        name="description"
        label={t("organisation.fields.description")}
      />
    </FormDialog>
  )
}

function withGrade(
  grades: SalaryGradeRef[],
  current: SalaryGradeRef | null | undefined
) {
  if (!current || grades.some((g) => g.uniqueId === current.uniqueId))
    return grades
  return [current, ...grades]
}

// Cost centres

export function CostCentreDialog({
  costCentre,
  onClose,
  onSaved,
}: {
  costCentre?: CostCentre
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const schema = useMemo(() => {
    const f = fields(t)
    return z.object({
      code: f.code,
      name: f.name,
      description: f.description,
      isActive: z.boolean(),
    })
  }, [t])
  type Input = z.input<typeof schema>
  type Output = z.output<typeof schema>
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: costCentre?.code ?? "",
      name: costCentre?.name ?? "",
      description: costCentre?.description ?? "",
      isActive: costCentre?.isActive ?? true,
    },
  })

  async function submit(values: Output) {
    const input = {
      name: values.name,
      description: values.description.trim() || null,
    }
    try {
      toast.success(
        costCentre
          ? await updateCostCentre({
              ...input,
              uniqueId: costCentre.uniqueId,
              isActive: values.isActive,
            })
          : await createCostCentre(input)
      )
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, ["code", "name", "description"])
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={
        costCentre
          ? t("organisation.cost_centre.edit")
          : t("organisation.cost_centre.add")
      }
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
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
        />
      </div>
      <TextareaField
        control={control}
        name="description"
        label={t("organisation.fields.description")}
      />
      {costCentre && (
        <SwitchField
          control={control}
          name="isActive"
          label={t("organisation.fields.active")}
          description={t("organisation.cost_centre.active_text")}
        />
      )}
    </FormDialog>
  )
}

// Levels

export function LevelDialog({
  level,
  nextLevel,
  onClose,
  onSaved,
}: {
  level?: OrgUnitType
  /** Suggested level number for a new one */
  nextLevel: number
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const schema = useMemo(() => {
    const f = fields(t)
    return z.object({
      name: f.name,
      description: f.description,
      level: f.whole(1, 20),
      isLegalEntity: z.boolean(),
      isActive: z.boolean(),
    })
  }, [t])
  type Input = z.input<typeof schema>
  type Output = z.output<typeof schema>
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: level?.name ?? "",
      description: level?.description ?? "",
      level: level?.level ?? Math.min(nextLevel, 20),
      isLegalEntity: level?.isLegalEntity ?? false,
      isActive: level?.isActive ?? true,
    },
  })

  async function submit(values: Output) {
    const input = {
      name: values.name,
      description: values.description.trim() || null,
      level: values.level,
      isLegalEntity: values.isLegalEntity,
    }
    try {
      toast.success(
        level
          ? await updateOrgUnitType({
              ...input,
              uniqueId: level.uniqueId,
              isActive: values.isActive,
            })
          : await createOrgUnitType(input)
      )
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, ["name", "description", "level"])
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={level ? t("organisation.level.edit") : t("organisation.level.add")}
      description={t("organisation.level.dialog_text")}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
    >
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <TextField
          control={control}
          name="name"
          label={t("organisation.fields.name")}
        />
        <TextField
          control={control}
          name="level"
          label={t("organisation.fields.level_number")}
          type="number"
          min={1}
          max={20}
        />
      </div>
      <TextareaField
        control={control}
        name="description"
        label={t("organisation.fields.description")}
      />
      <SwitchField
        control={control}
        name="isLegalEntity"
        label={t("organisation.fields.legal_entity")}
        description={t("organisation.level.legal_entity_text")}
      />
      {level && (
        <SwitchField
          control={control}
          name="isActive"
          label={t("organisation.fields.active")}
          description={t("organisation.level.active_text")}
        />
      )}
    </FormDialog>
  )
}

// Closing, deleting and history

export function CloseDialog({
  title,
  description,
  onClose,
  onConfirm,
}: {
  title: string
  description: string
  onClose: () => void
  /** Resolves with the success message */
  onConfirm: (effectiveTo: string) => Promise<string>
}) {
  const { t } = useTranslation()
  const [date, setDate] = useState(todayIso())
  const [isSaving, setIsSaving] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setIsSaving(true)
    try {
      toast.success(await onConfirm(date))
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <FormDialog
      title={title}
      description={description}
      onClose={onClose}
      onSubmit={submit}
      isSubmitting={isSaving}
    >
      <Field>
        <FieldLabel htmlFor="effective-to">
          {t("organisation.fields.effective_to")}
        </FieldLabel>
        <Input
          id="effective-to"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
        <FieldDescription>{t("organisation.close_date_text")}</FieldDescription>
      </Field>
    </FormDialog>
  )
}
