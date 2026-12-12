import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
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
  EMPLOYMENT_TYPES,
  MOVEMENT_REASONS,
  RELATIONSHIPS,
  SEPARATION_REASONS,
  createEmployeeContact,
  rehireEmployee,
  recordMovement,
  separateEmployee,
  updateEmployeeContact,
  updateEmployment,
  type ContactInput,
  type Employee,
  type EmployeeContact,
  type EmployeeOptions,
  type Employment,
  type EmploymentType,
  type Relationship,
  type SeparationReason,
} from "@/services/employees"
import { useValueOptions } from "./utils"

type Saved = () => void | Promise<void>

/** Schema pieces the dialogs share, rebuilt only when the language changes. */
function useDate() {
  const { t } = useTranslation()
  return useMemo(
    () => ({
      date: z.string().regex(DATE_PATTERN, t("organisation.errors.date")),
      optional: z
        .string()
        .refine(
          (v) => !v || DATE_PATTERN.test(v),
          t("organisation.errors.date")
        ),
      note: z
        .string()
        .max(1000, t("systemSettings.errors.too_long", { max: 1000 })),
      authority: z
        .string()
        .max(200, t("systemSettings.errors.too_long", { max: 200 })),
      required: t("validation.required"),
    }),
    [t]
  )
}

// Movements

const MOVEMENT_FIELDS = [
  "positionUniqueId",
  "reason",
  "effectiveFrom",
  "effectiveTo",
  "note",
  "appointmentAuthority",
] as const

/** Transfer, promotion, demotion, redesignation or acting appointment. */
export function MovementDialog({
  employee,
  options,
  onClose,
  onSaved,
}: {
  employee: Employee
  options: EmployeeOptions
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const valueOptions = useValueOptions()
  const d = useDate()
  const schema = useMemo(
    () =>
      z.object({
        positionUniqueId: z.string().min(1, d.required),
        reason: z.enum(MOVEMENT_REASONS),
        effectiveFrom: d.date,
        effectiveTo: d.optional,
        note: d.note,
        appointmentAuthority: d.authority,
      }),
    [d]
  )
  type Input = z.input<typeof schema>
  const form = useForm<Input, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      positionUniqueId: "",
      reason: "TRANSFER",
      effectiveFrom: todayIso(),
      effectiveTo: "",
      note: "",
      appointmentAuthority: "",
    },
  })
  const acting =
    useWatch({ control: form.control, name: "reason" }) === "ACTING"

  async function submit(values: z.output<typeof schema>) {
    try {
      toast.success(
        await recordMovement({
          employeeUniqueId: employee.uniqueId,
          positionUniqueId: values.positionUniqueId,
          reason: values.reason,
          effectiveFrom: values.effectiveFrom,
          effectiveTo: acting && values.effectiveTo ? values.effectiveTo : null,
          note: values.note.trim() || null,
          appointmentAuthority: values.appointmentAuthority.trim() || null,
        })
      )
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, MOVEMENT_FIELDS)
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={t("employees.movement.title")}
      description={t("employees.movement.text", {
        position: employee.position?.name ?? "—",
      })}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
    >
      <ComboboxField
        control={control}
        name="reason"
        label={t("employees.fields.reason")}
        options={valueOptions(MOVEMENT_REASONS)}
        searchable={false}
      />
      <ComboboxField
        control={control}
        name="positionUniqueId"
        label={
          acting
            ? t("employees.movement.acting_position")
            : t("employees.movement.new_position")
        }
        options={refOptions(
          options.positions,
          undefined,
          acting ? undefined : employee.position?.uniqueId
        )}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="effectiveFrom"
          label={t("employees.fields.effectiveFrom")}
          type="date"
        />
        {acting && (
          <TextField
            control={control}
            name="effectiveTo"
            label={t("employees.fields.effectiveTo")}
            type="date"
          />
        )}
      </div>
      <TextField
        control={control}
        name="appointmentAuthority"
        label={t("employees.fields.appointmentAuthority")}
        placeholder={t("employees.form.authority_placeholder")}
      />
      <TextareaField
        control={control}
        name="note"
        label={t("employees.fields.note")}
      />
    </FormDialog>
  )
}

// Separation

const SEPARATION_FIELDS = ["endDate", "reason", "note"] as const

export function SeparationDialog({
  employee,
  onClose,
  onSaved,
}: {
  employee: Employee
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const valueOptions = useValueOptions()
  const d = useDate()
  const schema = useMemo(
    () =>
      z.object({
        endDate: d.date,
        reason: z.string().min(1, d.required),
        note: d.note,
      }),
    [d]
  )
  type Input = z.input<typeof schema>
  const form = useForm<Input, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { endDate: todayIso(), reason: "", note: "" },
  })

  async function submit(values: z.output<typeof schema>) {
    try {
      toast.success(
        await separateEmployee({
          employeeUniqueId: employee.uniqueId,
          endDate: values.endDate,
          reason: values.reason as SeparationReason,
          note: values.note.trim() || null,
        })
      )
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, SEPARATION_FIELDS)
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={t("employees.separation.title")}
      description={t("employees.separation.text", { name: employee.fullName })}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
      submitLabel={t("employees.separation.confirm")}
    >
      <TextField
        control={control}
        name="endDate"
        label={t("employees.fields.lastDay")}
        type="date"
      />
      <ComboboxField
        control={control}
        name="reason"
        label={t("employees.fields.separationReason")}
        options={valueOptions(SEPARATION_REASONS)}
        searchable={false}
      />
      <TextareaField
        control={control}
        name="note"
        label={t("employees.fields.note")}
      />
    </FormDialog>
  )
}

// Rehire

const REHIRE_FIELDS = [
  "employment.positionUniqueId",
  "employment.employmentType",
  "employment.hireDate",
  "employment.probationEndDate",
  "employment.workLocationUniqueId",
  "employment.costCentreUniqueId",
  "employment.appointmentAuthority",
] as const

export function RehireDialog({
  employee,
  options,
  onClose,
  onSaved,
}: {
  employee: Employee
  options: EmployeeOptions
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const valueOptions = useValueOptions()
  const d = useDate()
  const schema = useMemo(
    () =>
      z.object({
        employment: z.object({
          positionUniqueId: z.string().min(1, d.required),
          employmentType: z.string().min(1, d.required),
          hireDate: d.date,
          probationEndDate: d.optional,
          workLocationUniqueId: z.string(),
          costCentreUniqueId: z.string(),
          appointmentAuthority: d.authority,
        }),
      }),
    [d]
  )
  type Input = z.input<typeof schema>
  const form = useForm<Input, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      employment: {
        positionUniqueId: "",
        employmentType: employee.employmentType ?? "PERMANENT",
        hireDate: todayIso(),
        probationEndDate: "",
        workLocationUniqueId: employee.workLocation?.uniqueId ?? NONE,
        costCentreUniqueId: NONE,
        appointmentAuthority: "",
      },
    },
  })

  async function submit({ employment }: z.output<typeof schema>) {
    try {
      toast.success(
        await rehireEmployee(employee.uniqueId, {
          positionUniqueId: employment.positionUniqueId,
          employmentType: employment.employmentType as EmploymentType,
          hireDate: employment.hireDate,
          probationEndDate: employment.probationEndDate || null,
          workLocationUniqueId: fromNone(employment.workLocationUniqueId),
          costCentreUniqueId: fromNone(employment.costCentreUniqueId),
          appointmentAuthority: employment.appointmentAuthority.trim() || null,
        })
      )
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, REHIRE_FIELDS)
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={t("employees.rehire.title")}
      description={t("employees.rehire.text", { name: employee.fullName })}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
    >
      <ComboboxField
        control={control}
        name="employment.positionUniqueId"
        label={t("employees.fields.position")}
        options={refOptions(options.positions)}
      />
      <ComboboxField
        control={control}
        name="employment.employmentType"
        label={t("employees.fields.employmentType")}
        options={valueOptions(EMPLOYMENT_TYPES)}
        searchable={false}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="employment.hireDate"
          label={t("employees.fields.hireDate")}
          type="date"
        />
        <TextField
          control={control}
          name="employment.probationEndDate"
          label={t("employees.fields.probationEndDate")}
          type="date"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <ComboboxField
          control={control}
          name="employment.workLocationUniqueId"
          label={t("employees.fields.workLocation")}
          options={refOptions(
            withCurrent(options.workLocations, employee.workLocation),
            t("organisation.none")
          )}
        />
        <ComboboxField
          control={control}
          name="employment.costCentreUniqueId"
          label={t("employees.fields.costCentre")}
          options={refOptions(
            options.costCentres,
            t("employees.form.from_position")
          )}
        />
      </div>
      <TextField
        control={control}
        name="employment.appointmentAuthority"
        label={t("employees.fields.appointmentAuthority")}
        placeholder={t("employees.form.authority_placeholder")}
      />
    </FormDialog>
  )
}

// Episode corrections

const EMPLOYMENT_FIELDS = [
  "employmentType",
  "probationEndDate",
  "confirmationDate",
  "workLocationUniqueId",
  "costCentreUniqueId",
] as const

export function EmploymentDialog({
  employment,
  options,
  onClose,
  onSaved,
}: {
  employment: Employment
  options: EmployeeOptions
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const valueOptions = useValueOptions()
  const d = useDate()
  const schema = useMemo(
    () =>
      z.object({
        employmentType: z.string().min(1, d.required),
        probationEndDate: d.optional,
        confirmationDate: d.optional,
        workLocationUniqueId: z.string(),
        costCentreUniqueId: z.string(),
      }),
    [d]
  )
  type Input = z.input<typeof schema>
  const initial: Input = {
    employmentType: employment.employmentType,
    probationEndDate: employment.probationEndDate ?? "",
    confirmationDate: employment.confirmationDate ?? "",
    workLocationUniqueId: employment.workLocation?.uniqueId ?? NONE,
    costCentreUniqueId: employment.costCentre?.uniqueId ?? NONE,
  }
  const form = useForm<Input, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: initial,
  })

  async function submit(values: z.output<typeof schema>) {
    try {
      const changes: Parameters<typeof updateEmployment>[0] = {
        uniqueId: employment.uniqueId,
      }
      if (values.employmentType !== initial.employmentType)
        changes.employmentType = values.employmentType as EmploymentType
      if (values.probationEndDate !== initial.probationEndDate)
        changes.probationEndDate = values.probationEndDate || null
      if (values.confirmationDate !== initial.confirmationDate)
        changes.confirmationDate = values.confirmationDate || null
      if (values.workLocationUniqueId !== initial.workLocationUniqueId)
        changes.workLocationUniqueId = fromNone(values.workLocationUniqueId)
      if (values.costCentreUniqueId !== initial.costCentreUniqueId)
        changes.costCentreUniqueId = fromNone(values.costCentreUniqueId)
      toast.success(await updateEmployment(changes))
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, EMPLOYMENT_FIELDS)
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={t("employees.employment.edit")}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
    >
      <ComboboxField
        control={control}
        name="employmentType"
        label={t("employees.fields.employmentType")}
        options={valueOptions(EMPLOYMENT_TYPES)}
        searchable={false}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="probationEndDate"
          label={t("employees.fields.probationEndDate")}
          type="date"
        />
        <TextField
          control={control}
          name="confirmationDate"
          label={t("employees.fields.confirmationDate")}
          type="date"
        />
      </div>
      <ComboboxField
        control={control}
        name="workLocationUniqueId"
        label={t("employees.fields.workLocation")}
        options={refOptions(
          withCurrent(options.workLocations, employment.workLocation),
          t("organisation.none")
        )}
      />
      <ComboboxField
        control={control}
        name="costCentreUniqueId"
        label={t("employees.fields.costCentre")}
        options={refOptions(
          withCurrent(options.costCentres, employment.costCentre),
          t("employees.form.from_position")
        )}
      />
    </FormDialog>
  )
}

/** Asks for one date, such as the last day of an acting appointment. */
export function DateDialog({
  title,
  label,
  description,
  initial,
  submitLabel,
  onClose,
  onConfirm,
}: {
  title: string
  label: string
  description?: string
  /** Defaults to today */
  initial?: string
  submitLabel?: string
  onClose: () => void
  onConfirm: (date: string) => Promise<string>
}) {
  const { t } = useTranslation()
  const [date, setDate] = useState(initial ?? todayIso())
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
      onClose={onClose}
      onSubmit={submit}
      isSubmitting={isSaving}
      submitLabel={submitLabel}
    >
      <Field>
        <FieldLabel htmlFor="dialog-date">{label}</FieldLabel>
        <Input
          id="dialog-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
        {description && <FieldDescription>{description}</FieldDescription>}
      </Field>
    </FormDialog>
  )
}

// Contacts

const CONTACT_FIELDS = [
  "name",
  "relationship",
  "phone",
  "email",
  "address",
] as const

export function ContactDialog({
  employee,
  contact,
  onClose,
  onSaved,
}: {
  employee: Employee
  /** Set to edit; leave out to add */
  contact?: EmployeeContact
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const valueOptions = useValueOptions()
  const d = useDate()
  const schema = useMemo(
    () =>
      z
        .object({
          name: z
            .string()
            .trim()
            .min(1, d.required)
            .max(200, t("systemSettings.errors.too_long", { max: 200 })),
          relationship: z.string().min(1, d.required),
          phone: z.string().trim().max(30),
          email: z
            .string()
            .trim()
            .refine(
              (v) => !v || z.email().safeParse(v).success,
              t("validation.email")
            ),
          address: z.string().trim().max(500),
          isEmergencyContact: z.boolean(),
          isNextOfKin: z.boolean(),
        })
        .refine((v) => v.phone || v.email, {
          path: ["phone"],
          message: t("employees.errors.phone_or_email"),
        }),
    [d, t]
  )
  type Input = z.input<typeof schema>
  const initial: Input = {
    name: contact?.name ?? "",
    relationship: contact?.relationship ?? "",
    phone: contact?.phone ?? "",
    email: contact?.email ?? "",
    address: contact?.address ?? "",
    isEmergencyContact: contact?.isEmergencyContact ?? true,
    isNextOfKin: contact?.isNextOfKin ?? false,
  }
  const form = useForm<Input, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: initial,
  })

  async function submit(values: z.output<typeof schema>) {
    const input: ContactInput = {
      name: values.name,
      relationship: values.relationship as Relationship,
      phone: values.phone || null,
      email: values.email || null,
      address: values.address || null,
      isEmergencyContact: values.isEmergencyContact,
      isNextOfKin: values.isNextOfKin,
    }
    try {
      toast.success(
        contact
          ? await updateEmployeeContact({
              ...input,
              uniqueId: contact.uniqueId,
            })
          : await createEmployeeContact(employee.uniqueId, input)
      )
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, CONTACT_FIELDS)
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={
        contact ? t("employees.contacts.edit") : t("employees.contacts.add")
      }
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
    >
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <TextField
          control={control}
          name="name"
          label={t("employees.fields.name")}
        />
        <ComboboxField
          control={control}
          name="relationship"
          label={t("employees.fields.relationship")}
          options={valueOptions(RELATIONSHIPS)}
          searchable={false}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="phone"
          label={t("employees.fields.phone")}
          type="tel"
        />
        <TextField
          control={control}
          name="email"
          label={t("employees.fields.email")}
          type="email"
        />
      </div>
      <TextField
        control={control}
        name="address"
        label={t("employees.fields.address")}
      />
      <SwitchField
        control={control}
        name="isNextOfKin"
        label={t("employees.fields.isNextOfKin")}
      />
      <SwitchField
        control={control}
        name="isEmergencyContact"
        label={t("employees.fields.isEmergencyContact")}
      />
    </FormDialog>
  )
}
