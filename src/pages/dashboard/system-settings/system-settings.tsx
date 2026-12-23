import { useEffect, useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Controller,
  useForm,
  type Control,
  type FieldPath,
  type FieldValues,
  useWatch,
} from "react-hook-form"
import { useLoaderData } from "react-router"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { toast } from "sonner"
import { z } from "zod"

import { ComboboxField } from "@/components/form/combobox-field"
import { TextareaField } from "@/components/form/form-kit"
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
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { useAuth } from "@/context/auth-context"
import { useSettings } from "@/context/settings-context"
import { formatDateTime } from "@/lib/format"
import { hasPermission, PERMISSIONS } from "@/lib/permissions"
import { showSaveError } from "@/lib/form-errors"
import {
  ColorField,
  HeaderFieldsPicker,
  HeaderPreview,
  LogoHeightField,
} from "./document-header-setting"
import { LogoSetting } from "./logo-setting"
import { EMPLOYMENT_TYPES, SEPARATION_REASONS } from "@/services/employees"
import { fetchPayComponentOptions, type PayComponent } from "@/services/payroll"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import {
  JURISDICTIONS,
  HEADER_FIELDS,
  LOGO_HEIGHT_MM,
  ORG_CLASSIFICATIONS,
  WEEKDAYS,
  updateSettings,
  type OrganisationSettings,
  type fetchSettings,
  type Settings,
} from "@/services/settings"

/** Mirrors the limits in backend/src/settings.rs; the server checks again. */
/** "90, 60, 30, 7" as numbers, without repeats, largest first. */
/** One checklist item per line, blanks and repeats dropped. */
function parseLines(value: string): string[] {
  const seen = new Set<string>()
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => {
      const key = line.toLowerCase()
      if (!line || seen.has(key)) return false
      seen.add(key)
      return true
    })
}

function parseDays(value: string): number[] {
  const days = value
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean)
    .map(Number)
  return [...new Set(days)].sort((a, b) => b - a)
}

const CODE_PREFIXES = [
  "orgUnitPrefix",
  "positionPrefix",
  "costCentrePrefix",
  "workLocationPrefix",
  "cadrePrefix",
  "documentTypePrefix",
  "salaryScalePrefix",
  "payComponentPrefix",
  "leaveTypePrefix",
  "leaveRequestPrefix",
  "shiftTypePrefix",
] as const

function createSchema(t: TFunction) {
  const whole = (min: number, max: number) =>
    z.coerce
      .number<string | number>()
      .int(t("systemSettings.errors.whole_number"))
      .min(min, t("systemSettings.errors.between", { min, max }))
      .max(max, t("systemSettings.errors.between", { min, max }))

  const prefix = z
    .string()
    .trim()
    .max(10, t("systemSettings.errors.too_long", { max: 10 }))
    .regex(/^[A-Za-z0-9/-]*$/, t("systemSettings.errors.prefix"))

  const optional = (max: number) =>
    z.string().trim().max(max, t("systemSettings.errors.too_long", { max }))

  const account = z
    .string()
    .trim()
    .min(1, t("validation.required"))
    .max(100, t("systemSettings.errors.too_long", { max: 100 }))

  return z.object({
    organisation: z.object({
      legalName: optional(200),
      tradingName: optional(200),
      registrationNumber: optional(50),
      tin: z
        .string()
        .trim()
        .refine(
          (v) => v === "" || /^\d{9}$/.test(v.replace(/[-\s]/g, "")),
          t("systemSettings.errors.tin")
        ),
      classification: z.enum(ORG_CLASSIFICATIONS),
      jurisdiction: z.enum(JURISDICTIONS),
      vrn: optional(30),
      phone: optional(30),
      email: z.union([z.literal(""), z.email(t("validation.email"))]),
      postalAddress: optional(300),
      physicalAddress: optional(300),
    }),
    branding: z.object({
      primaryColor: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/, t("systemSettings.errors.color")),
      accentColor: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/, t("systemSettings.errors.color")),
    }),
    documents: z.object({
      headerFields: z.array(z.enum(HEADER_FIELDS)),
      logoHeight: z
        .number()
        .int()
        .min(LOGO_HEIGHT_MM[0])
        .max(LOGO_HEIGHT_MM[1]),
    }),
    general: z.object({
      appName: z
        .string()
        .trim()
        .min(1, t("validation.required"))
        .max(100, t("systemSettings.errors.too_long", { max: 100 })),
      supportEmail: z.union([z.literal(""), z.email(t("validation.email"))]),
    }),
    localisation: z.object({
      defaultLocale: z.string().min(1, t("validation.required")),
      timezone: z.string().min(1, t("validation.required")),
      currency: z
        .string()
        .regex(/^[A-Za-z]{3}$/, t("systemSettings.errors.currency")),
      dateFormat: z.string().min(1, t("validation.required")),
    }),
    security: z.object({
      allowSelfRegistration: z.boolean(),
      googleSignInEnabled: z.boolean(),
      passwordMinLength: whole(8, 128),
      maxLoginAttempts: whole(1, 20),
      lockoutMinutes: whole(1, 1440),
      passwordResetMinutes: whole(5, 1440),
      emailVerificationDays: whole(1, 30),
    }),
    retention: z.object({
      softDeletedDays: whole(0, 3650),
    }),
    employees: z.object({
      numberPrefix: z
        .string()
        .trim()
        .max(10, t("systemSettings.errors.too_long", { max: 10 }))
        .regex(/^[A-Za-z0-9/-]*$/, t("systemSettings.errors.prefix")),
      numberDigits: whole(1, 10),
      minimumAge: whole(12, 25),
      retirementAge: whole(40, 80),
      enforceHeadcount: z.boolean(),
      licenceWarningDays: whole(1, 365),
      requireChangeApproval: z.boolean(),
    }),
    codes: z.object({
      orgUnitPrefix: prefix,
      positionPrefix: prefix,
      costCentrePrefix: prefix,
      workLocationPrefix: prefix,
      cadrePrefix: prefix,
      documentTypePrefix: prefix,
      salaryScalePrefix: prefix,
      payComponentPrefix: prefix,
      leaveTypePrefix: prefix,
      leaveRequestPrefix: prefix,
      shiftTypePrefix: prefix,
      digits: whole(1, 10),
    }),
    contracts: z.object({
      numberPrefix: z
        .string()
        .trim()
        .max(10, t("systemSettings.errors.too_long", { max: 10 }))
        .regex(/^[A-Za-z0-9/-]*$/, t("systemSettings.errors.prefix")),
      numberDigits: whole(1, 10),
      allowedTypes: z
        .array(z.enum(EMPLOYMENT_TYPES))
        .min(1, t("systemSettings.errors.contract_types")),
      requireReview: z.boolean(),
      separateDuties: z.boolean(),
      // Typed as "90, 60, 30, 7"; sent as numbers, largest first.
      reminderDays: z
        .string()
        .trim()
        .refine(
          (v) =>
            v === "" ||
            v
              .split(",")
              .every((d) => /^\d+$/.test(d.trim()) && +d >= 1 && +d <= 365),
          t("systemSettings.errors.reminder_days")
        )
        .refine(
          (v) => parseDays(v).length <= 6,
          t("systemSettings.errors.reminder_days")
        ),
      maxProbationMonths: whole(0, 24),
      maxFixedTermMonths: whole(0, 120),
      defaultNoticeDays: whole(0, 365),
      defaultFramework: optional(200),
    }),
    pay: z
      .object({
        useGrades: z.boolean(),
        allowUngraded: z.boolean(),
        separateDuties: z.boolean(),
        prorate: z.boolean(),
        approvalLevels: whole(1, 3),
        netChangePercent: whole(0, 100),
        salaryExpenseAccount: account,
        contributionsExpenseAccount: account,
        netPayAccount: account,
        deductionsAccount: account,
      })
      .refine((p) => p.useGrades || p.allowUngraded, {
        path: ["allowUngraded"],
        message: t("systemSettings.errors.pay_basis"),
      }),
    leave: z.object({
      requireApproval: z.boolean(),
      separateDuties: z.boolean(),
      fareComponent: z.string(),
    }),
    attendance: z.object({
      graceMinutes: whole(0, 120),
      dayStart: z
        .string()
        .regex(
          /^([01]\d|2[0-3]):[0-5]\d$/,
          t("systemSettings.errors.clock_time")
        ),
      dayEnd: z
        .string()
        .regex(
          /^([01]\d|2[0-3]):[0-5]\d$/,
          t("systemSettings.errors.clock_time")
        ),
      breakMinutes: whole(0, 240),
      maxOvertimeHours: whole(0, 400),
      overtimeCycleDays: whole(1, 62),
      ordinaryRate: whole(100, 500),
      nightRate: whole(100, 500),
      restDayRate: whole(100, 500),
      holidayRate: whole(100, 500),
      overtimeComponent: z.string(),
      requireApproval: z.boolean(),
      separateDuties: z.boolean(),
    }),
    shifts: z.object({
      dailyRestHours: whole(0, 24),
      maxConsecutiveDays: whole(1, 13),
      maxShiftHours: whole(1, 24),
      nightStart: z
        .string()
        .regex(
          /^([01]\d|2[0-3]):[0-5]\d$/,
          t("systemSettings.errors.clock_time")
        ),
      nightEnd: z
        .string()
        .regex(
          /^([01]\d|2[0-3]):[0-5]\d$/,
          t("systemSettings.errors.clock_time")
        ),
      requireSwapApproval: z.boolean(),
      separateDuties: z.boolean(),
    }),
    exits: z.object({
      requireApproval: z.boolean(),
      separateDuties: z.boolean(),
      // Typed one per line; sent as a list.
      clearanceItems: z
        .string()
        .refine(
          (v) => parseLines(v).length <= 30,
          t("systemSettings.errors.clearance_count", { max: 30 })
        )
        .refine(
          (v) => parseLines(v).every((line) => line.length <= 200),
          t("systemSettings.errors.clearance_length", { max: 200 })
        ),
      dailyRateDivisor: whole(1, 31),
      noticePayReasons: z.array(z.enum(SEPARATION_REASONS)),
      noticeRecoveryReasons: z.array(z.enum(SEPARATION_REASONS)),
      severanceReasons: z.array(z.enum(SEPARATION_REASONS)),
      severanceDaysPerYear: whole(0, 60),
      severanceMaxYears: whole(0, 50),
      severanceMinMonths: whole(0, 120),
      recoverLoans: z.boolean(),
      leavePayComponent: z.string(),
      noticePayComponent: z.string(),
      severanceComponent: z.string(),
    }),
    calendar: z.object({
      workingDays: z
        .array(z.enum(WEEKDAYS))
        .min(1, t("systemSettings.errors.working_days")),
      weeklyHours: whole(1, 45),
    }),
  })
}

type Schema = ReturnType<typeof createSchema>
type FormInput = z.input<Schema>
type FormOutput = z.output<Schema>

const ORG_TEXT_FIELDS = [
  "tradingName",
  "registrationNumber",
  "tin",
  "vrn",
  "phone",
  "email",
  "postalAddress",
  "physicalAddress",
] as const

function toFormValues(settings: Settings): FormInput {
  const o = settings.organisation
  return {
    organisation: {
      legalName: o.legalName,
      classification: o.classification,
      jurisdiction: o.jurisdiction,
      ...Object.fromEntries(ORG_TEXT_FIELDS.map((f) => [f, o[f] ?? ""])),
    } as FormInput["organisation"],
    general: {
      appName: settings.general.appName,
      supportEmail: settings.general.supportEmail ?? "",
    },
    localisation: { ...settings.localisation },
    security: { ...settings.security },
    retention: { ...settings.retention },
    employees: { ...settings.employees },
    codes: { ...settings.codes },
    pay: { ...settings.pay },
    contracts: {
      ...settings.contracts,
      reminderDays: settings.contracts.reminderDays.join(", "),
    },
    leave: {
      ...settings.leave,
      fareComponent: settings.leave.fareComponent ?? "",
    },
    shifts: { ...settings.shifts },
    attendance: {
      ...settings.attendance,
      overtimeComponent: settings.attendance.overtimeComponent ?? "",
    },
    exits: {
      ...settings.exits,
      clearanceItems: settings.exits.clearanceItems.join("\n"),
      leavePayComponent: settings.exits.leavePayComponent ?? "",
      noticePayComponent: settings.exits.noticePayComponent ?? "",
      severanceComponent: settings.exits.severanceComponent ?? "",
    },
    calendar: { ...settings.calendar },
    branding: { ...settings.branding },
    documents: {
      headerFields: [...settings.documents.headerFields],
      logoHeight: settings.documents.logoHeight,
    },
  }
}

/** Every name the browser knows, plus the saved one in case it is not among them. */
function supportedValues(kind: "timeZone" | "currency", current: string) {
  const values = Intl.supportedValuesOf(kind)
  return values.includes(current) ? values : [current, ...values]
}

function displayName(
  type: "language" | "currency",
  code: string,
  locale: string
): string {
  try {
    const name = new Intl.DisplayNames([locale], { type }).of(code)
    return name && name !== code ? `${name} (${code})` : code
  } catch {
    return code
  }
}

function SwitchField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
}: {
  control: Control<T>
  name: FieldPath<T>
  label: string
  description: string
  disabled: boolean
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor={name}>{label}</FieldLabel>
            <FieldDescription>{description}</FieldDescription>
          </FieldContent>
          <Switch
            id={name}
            checked={Boolean(field.value)}
            onCheckedChange={field.onChange}
            disabled={disabled}
          />
        </Field>
      )}
    />
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>{children}</FieldGroup>
      </CardContent>
    </Card>
  )
}

/** Every field the form has, as the server names them in errors. */
const SERVER_FIELDS = [
  "documents.logoHeight",
  "organisation.legalName",
  "organisation.tradingName",
  "organisation.registrationNumber",
  "organisation.tin",
  "organisation.vrn",
  "organisation.phone",
  "organisation.email",
  "organisation.postalAddress",
  "organisation.physicalAddress",
  "general.appName",
  "general.supportEmail",
  "localisation.defaultLocale",
  "localisation.timezone",
  "localisation.currency",
  "localisation.dateFormat",
  "security.passwordMinLength",
  "security.maxLoginAttempts",
  "security.lockoutMinutes",
  "security.passwordResetMinutes",
  "security.emailVerificationDays",
  "retention.softDeletedDays",
  "employees.numberPrefix",
  "employees.numberDigits",
  "employees.minimumAge",
  "employees.retirementAge",
  "employees.licenceWarningDays",
  "codes.orgUnitPrefix",
  "codes.positionPrefix",
  "codes.costCentrePrefix",
  "codes.workLocationPrefix",
  "codes.cadrePrefix",
  "codes.documentTypePrefix",
  "codes.salaryScalePrefix",
  "codes.payComponentPrefix",
  "codes.leaveTypePrefix",
  "codes.leaveRequestPrefix",
  "codes.shiftTypePrefix",
  "shifts.dailyRestHours",
  "shifts.maxConsecutiveDays",
  "shifts.maxShiftHours",
  "shifts.nightStart",
  "shifts.nightEnd",
  "attendance.graceMinutes",
  "attendance.dayStart",
  "attendance.dayEnd",
  "attendance.breakMinutes",
  "attendance.maxOvertimeHours",
  "attendance.overtimeCycleDays",
  "attendance.ordinaryRate",
  "attendance.nightRate",
  "attendance.restDayRate",
  "attendance.holidayRate",
  "codes.digits",
  "contracts.numberPrefix",
  "contracts.numberDigits",
  "contracts.allowedTypes",
  "contracts.reminderDays",
  "contracts.maxProbationMonths",
  "contracts.maxFixedTermMonths",
  "contracts.defaultNoticeDays",
  "contracts.defaultFramework",
  "pay.allowUngraded",
  "pay.approvalLevels",
  "pay.netChangePercent",
  "pay.salaryExpenseAccount",
  "pay.contributionsExpenseAccount",
  "pay.netPayAccount",
  "pay.deductionsAccount",
  "exits.clearanceItems",
  "exits.dailyRateDivisor",
  "exits.severanceDaysPerYear",
  "exits.severanceMaxYears",
  "exits.severanceMinMonths",
  "exits.leavePayComponent",
  "exits.noticePayComponent",
  "exits.severanceComponent",
  "calendar.workingDays",
  "calendar.weeklyHours",
  "branding.primaryColor",
  "branding.accentColor",
] as const

const SystemSettingsPage = () => {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { refresh } = useSettings()
  const loaded = useLoaderData() as Awaited<ReturnType<typeof fetchSettings>>
  const canManage = hasPermission(user, PERMISSIONS.SETTINGS.MANAGE)
  // Earning components for the final-pay pickers.
  const [earnings, setEarnings] = useState<PayComponent[]>([])
  useEffect(() => {
    void fetchPayComponentOptions(["EARNING", "BENEFIT"]).then(
      setEarnings,
      () => {}
    )
  }, [])
  const readOnly = !canManage

  const schema = useMemo(() => createSchema(t), [t])
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(loaded.settings),
  })
  const { control, formState } = form

  const timezone = useWatch({ control, name: "localisation.timezone" })
  const currency = useWatch({ control, name: "localisation.currency" })
  const timezoneOptions = useMemo(
    () =>
      supportedValues("timeZone", timezone).map((zone) => ({
        value: zone,
        label: zone.replaceAll("_", " "),
      })),
    [timezone]
  )
  const currencyOptions = useMemo(
    () =>
      supportedValues("currency", currency.toUpperCase()).map((code) => ({
        value: code,
        label: displayName("currency", code, i18n.language),
      })),
    [currency, i18n.language]
  )
  const localeOptions = loaded.locales.map((code) => ({
    value: code,
    label: displayName("language", code, i18n.language),
  }))
  const dateFormatOptions = loaded.dateFormats.map((format) => ({
    value: format,
    label: format,
  }))

  async function onSubmit(values: FormOutput) {
    try {
      const organisation: Partial<OrganisationSettings> = {
        legalName: values.organisation.legalName,
        classification: values.organisation.classification,
        jurisdiction: values.organisation.jurisdiction,
      }
      for (const f of ORG_TEXT_FIELDS) {
        organisation[f] = values.organisation[f] || null
      }
      const saved = await updateSettings({
        ...values,
        organisation,
        general: {
          appName: values.general.appName,
          supportEmail: values.general.supportEmail || null,
        },
        contracts: {
          ...values.contracts,
          reminderDays: parseDays(values.contracts.reminderDays),
        },
        attendance: {
          ...values.attendance,
          overtimeComponent: values.attendance.overtimeComponent || "",
        },
        leave: {
          ...values.leave,
          fareComponent: values.leave.fareComponent || "",
        },
        exits: {
          ...values.exits,
          clearanceItems: parseLines(values.exits.clearanceItems),
          leavePayComponent: values.exits.leavePayComponent || null,
          noticePayComponent: values.exits.noticePayComponent || null,
          severanceComponent: values.exits.severanceComponent || null,
        },
      })
      form.reset(toFormValues(saved.data))
      await refresh()
      toast.success(saved.message)
    } catch (err) {
      showSaveError(form, err, SERVER_FIELDS)
    }
  }

  const updatedAt = loaded.settings.updatedAt

  return (
    <form className="w-full space-y-6" onSubmit={form.handleSubmit(onSubmit)}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("systemSettings.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {readOnly
              ? t("systemSettings.read_only")
              : t("systemSettings.description")}
          </p>
          {updatedAt && (
            <p className="mt-1 text-xs text-muted-foreground">
              {t("systemSettings.last_saved", {
                date: formatDateTime(updatedAt),
              })}
            </p>
          )}
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!formState.isDirty || formState.isSubmitting}
              onClick={() => form.reset()}
            >
              {t("actions.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={!formState.isDirty || formState.isSubmitting}
            >
              {formState.isSubmitting ? t("actions.saving") : t("actions.save")}
            </Button>
          </div>
        )}
      </div>

      <fieldset disabled={readOnly} className="space-y-6">
        <Section
          title={t("systemSettings.organisation.title")}
          description={t("systemSettings.organisation.description")}
        >
          <TextField
            control={control}
            name="organisation.legalName"
            label={t("systemSettings.organisation.legal_name")}
            maxLength={200}
          />
          <TextField
            control={control}
            name="organisation.tradingName"
            label={t("systemSettings.organisation.trading_name")}
            maxLength={200}
          />
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              control={control}
              name="organisation.registrationNumber"
              label={t("systemSettings.organisation.registration_number")}
              maxLength={50}
            />
            <TextField
              control={control}
              name="organisation.tin"
              label={t("systemSettings.organisation.tin")}
              placeholder="123-456-789"
              inputMode="numeric"
            />
            <TextField
              control={control}
              name="organisation.vrn"
              label={t("systemSettings.organisation.vrn")}
              placeholder="40-012345-A"
              maxLength={30}
            />
            <ComboboxField
              control={control}
              name="organisation.classification"
              label={t("systemSettings.organisation.classification")}
              options={ORG_CLASSIFICATIONS.map((value) => ({
                value,
                label: t(
                  `systemSettings.organisation.classifications.${value}`
                ),
              }))}
              searchable={false}
              disabled={readOnly}
            />
            <ComboboxField
              control={control}
              name="organisation.jurisdiction"
              label={t("systemSettings.organisation.jurisdiction")}
              options={JURISDICTIONS.map((value) => ({
                value,
                label: t(`systemSettings.organisation.jurisdictions.${value}`),
              }))}
              searchable={false}
              disabled={readOnly}
            />
            <TextField
              control={control}
              name="organisation.phone"
              label={t("systemSettings.organisation.phone")}
              type="tel"
              placeholder="+255 22 000 0000"
            />
            <TextField
              control={control}
              name="organisation.email"
              label={t("systemSettings.organisation.email")}
              type="email"
            />
          </div>
          <TextField
            control={control}
            name="organisation.postalAddress"
            label={t("systemSettings.organisation.postal_address")}
            placeholder="P.O. Box 9083, Dodoma"
          />
          <TextField
            control={control}
            name="organisation.physicalAddress"
            label={t("systemSettings.organisation.physical_address")}
          />
          <LogoSetting
            logoUri={loaded.settings.organisation.logoUri}
            canManage={canManage}
          />
        </Section>

        <Section
          title={t("systemSettings.documents.title")}
          description={t("systemSettings.documents.description")}
        >
          <div className="grid gap-6 sm:grid-cols-2">
            <ColorField
              control={control}
              name="branding.primaryColor"
              label={t("systemSettings.documents.primary_color")}
              description={t("systemSettings.documents.primary_color_help")}
              disabled={readOnly}
            />
            <ColorField
              control={control}
              name="branding.accentColor"
              label={t("systemSettings.documents.accent_color")}
              description={t("systemSettings.documents.accent_color_help")}
              disabled={readOnly}
            />
          </div>
          <div className="grid gap-6 xl:grid-cols-[minmax(16rem,22rem)_1fr]">
            <div className="space-y-6">
              <HeaderFieldsPicker
                control={control}
                name="documents.headerFields"
                disabled={readOnly}
              />
              <LogoHeightField
                control={control}
                name="documents.logoHeight"
                disabled={readOnly}
              />
            </div>
            <HeaderPreview control={control} />
          </div>
        </Section>

        <Section
          title={t("systemSettings.general.title")}
          description={t("systemSettings.general.description")}
        >
          <TextField
            control={control}
            name="general.appName"
            label={t("systemSettings.general.app_name")}
            maxLength={100}
          />
          <TextField
            control={control}
            name="general.supportEmail"
            label={t("systemSettings.general.support_email")}
            type="email"
            placeholder="hr@example.go.tz"
          />
        </Section>

        <Section
          title={t("systemSettings.localisation.title")}
          description={t("systemSettings.localisation.description")}
        >
          <ComboboxField
            control={control}
            name="localisation.defaultLocale"
            label={t("systemSettings.localisation.default_locale")}
            options={localeOptions}
            searchable={false}
            disabled={readOnly}
          />
          <ComboboxField
            control={control}
            name="localisation.timezone"
            label={t("systemSettings.localisation.timezone")}
            options={timezoneOptions}
            disabled={readOnly}
          />
          <ComboboxField
            control={control}
            name="localisation.currency"
            label={t("systemSettings.localisation.currency")}
            options={currencyOptions}
            disabled={readOnly}
          />
          <ComboboxField
            control={control}
            name="localisation.dateFormat"
            label={t("systemSettings.localisation.date_format")}
            options={dateFormatOptions}
            searchable={false}
            disabled={readOnly}
          />
        </Section>

        <Section
          title={t("systemSettings.security.title")}
          description={t("systemSettings.security.description")}
        >
          <SwitchField
            control={control}
            name="security.allowSelfRegistration"
            label={t("systemSettings.security.allow_self_registration")}
            description={t(
              "systemSettings.security.allow_self_registration_text"
            )}
            disabled={readOnly}
          />
          <SwitchField
            control={control}
            name="security.googleSignInEnabled"
            label={t("systemSettings.security.google_sign_in")}
            description={t("systemSettings.security.google_sign_in_text")}
            disabled={readOnly}
          />
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              control={control}
              name="security.passwordMinLength"
              label={t("systemSettings.security.password_min_length")}
              type="number"
              min={8}
              max={128}
            />
            <TextField
              control={control}
              name="security.maxLoginAttempts"
              label={t("systemSettings.security.max_login_attempts")}
              type="number"
              min={1}
              max={20}
            />
            <TextField
              control={control}
              name="security.lockoutMinutes"
              label={t("systemSettings.security.lockout_minutes")}
              type="number"
              min={1}
              max={1440}
            />
            <TextField
              control={control}
              name="security.passwordResetMinutes"
              label={t("systemSettings.security.password_reset_minutes")}
              type="number"
              min={5}
              max={1440}
            />
            <TextField
              control={control}
              name="security.emailVerificationDays"
              label={t("systemSettings.security.email_verification_days")}
              type="number"
              min={1}
              max={30}
            />
          </div>
        </Section>

        <Section
          title={t("systemSettings.retention.title")}
          description={t("systemSettings.retention.description")}
        >
          <TextField
            control={control}
            name="retention.softDeletedDays"
            label={t("systemSettings.retention.soft_deleted_days")}
            type="number"
            min={0}
            max={3650}
          />
        </Section>

        <Section
          title={t("systemSettings.employees.title")}
          description={t("systemSettings.employees.description")}
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <TextField
              control={control}
              name="employees.numberPrefix"
              label={t("systemSettings.employees.number_prefix")}
              autoComplete="off"
            />
            <TextField
              control={control}
              name="employees.numberDigits"
              label={t("systemSettings.employees.number_digits")}
              type="number"
              min={1}
              max={10}
            />
            <TextField
              control={control}
              name="employees.minimumAge"
              label={t("systemSettings.employees.minimum_age")}
              type="number"
              min={12}
              max={25}
            />
            <TextField
              control={control}
              name="employees.retirementAge"
              label={t("systemSettings.employees.retirement_age")}
              type="number"
              min={40}
              max={80}
            />
            <TextField
              control={control}
              name="employees.licenceWarningDays"
              label={t("systemSettings.employees.licence_warning_days")}
              type="number"
              min={1}
              max={365}
            />
          </div>
          <SwitchField
            control={control}
            name="employees.enforceHeadcount"
            label={t("systemSettings.employees.enforce_headcount")}
            description={t(
              "systemSettings.employees.enforce_headcount_description"
            )}
            disabled={readOnly}
          />
          <SwitchField
            control={control}
            name="employees.requireChangeApproval"
            label={t("systemSettings.employees.require_change_approval")}
            description={t(
              "systemSettings.employees.require_change_approval_description"
            )}
            disabled={readOnly}
          />
        </Section>

        <Section
          title={t("systemSettings.codes.title")}
          description={t("systemSettings.codes.description")}
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {CODE_PREFIXES.map((name) => (
              <TextField
                key={name}
                control={control}
                name={`codes.${name}`}
                label={t(`systemSettings.codes.${name}`)}
                autoComplete="off"
              />
            ))}
            <TextField
              control={control}
              name="codes.digits"
              label={t("systemSettings.codes.digits")}
              type="number"
              min={1}
              max={10}
            />
          </div>
        </Section>

        <Section
          title={t("systemSettings.contracts.title")}
          description={t("systemSettings.contracts.description")}
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <TextField
              control={control}
              name="contracts.numberPrefix"
              label={t("systemSettings.contracts.number_prefix")}
              autoComplete="off"
            />
            <TextField
              control={control}
              name="contracts.numberDigits"
              label={t("systemSettings.contracts.number_digits")}
              type="number"
              min={1}
              max={10}
            />
          </div>
          <Controller
            control={control}
            name="contracts.allowedTypes"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid || undefined}>
                <FieldLabel>
                  {t("systemSettings.contracts.allowed_types")}
                </FieldLabel>
                <div className="flex flex-wrap gap-2">
                  {EMPLOYMENT_TYPES.map((type) => {
                    const on = field.value.includes(type)
                    return (
                      <Button
                        key={type}
                        type="button"
                        size="sm"
                        variant={on ? "default" : "outline"}
                        aria-pressed={on}
                        disabled={readOnly}
                        onClick={() =>
                          field.onChange(
                            on
                              ? field.value.filter((v) => v !== type)
                              : EMPLOYMENT_TYPES.filter(
                                  (v) => v === type || field.value.includes(v)
                                )
                          )
                        }
                      >
                        {t(`employees.values.${type}`)}
                      </Button>
                    )
                  })}
                </div>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <TextField
              control={control}
              name="contracts.reminderDays"
              label={t("systemSettings.contracts.reminder_days")}
              placeholder="90, 60, 30, 7"
              autoComplete="off"
            />
            <TextField
              control={control}
              name="contracts.defaultNoticeDays"
              label={t("systemSettings.contracts.default_notice_days")}
              type="number"
              min={0}
              max={365}
            />
            <TextField
              control={control}
              name="contracts.maxProbationMonths"
              label={t("systemSettings.contracts.max_probation_months")}
              type="number"
              min={0}
              max={24}
            />
            <TextField
              control={control}
              name="contracts.maxFixedTermMonths"
              label={t("systemSettings.contracts.max_fixed_term_months")}
              type="number"
              min={0}
              max={120}
            />
          </div>
          <TextField
            control={control}
            name="contracts.defaultFramework"
            label={t("systemSettings.contracts.default_framework")}
            placeholder={t(
              "systemSettings.contracts.default_framework_placeholder"
            )}
          />
          <SwitchField
            control={control}
            name="contracts.requireReview"
            label={t("systemSettings.contracts.require_review")}
            description={t(
              "systemSettings.contracts.require_review_description"
            )}
            disabled={readOnly}
          />
          <SwitchField
            control={control}
            name="contracts.separateDuties"
            label={t("systemSettings.contracts.separate_duties")}
            description={t(
              "systemSettings.contracts.separate_duties_description"
            )}
            disabled={readOnly}
          />
        </Section>

        <Section
          title={t("systemSettings.pay.title")}
          description={t("systemSettings.pay.description")}
        >
          <SwitchField
            control={control}
            name="pay.useGrades"
            label={t("systemSettings.pay.use_grades")}
            description={t("systemSettings.pay.use_grades_description")}
            disabled={readOnly}
          />
          <SwitchField
            control={control}
            name="pay.allowUngraded"
            label={t("systemSettings.pay.allow_ungraded")}
            description={t("systemSettings.pay.allow_ungraded_description")}
            disabled={readOnly}
          />
          <FieldError errors={[formState.errors.pay?.allowUngraded]} />
          <SwitchField
            control={control}
            name="pay.prorate"
            label={t("systemSettings.pay.prorate")}
            description={t("systemSettings.pay.prorate_description")}
            disabled={readOnly}
          />
          <SwitchField
            control={control}
            name="pay.separateDuties"
            label={t("systemSettings.pay.separate_duties")}
            description={t("systemSettings.pay.separate_duties_description")}
            disabled={readOnly}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              control={control}
              name="pay.approvalLevels"
              label={t("systemSettings.pay.approval_levels")}
              type="number"
              min={1}
              max={3}
            />
            <TextField
              control={control}
              name="pay.netChangePercent"
              label={t("systemSettings.pay.net_change_percent")}
              type="number"
              min={0}
              max={100}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {t("systemSettings.pay.runs_help")}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              control={control}
              name="pay.salaryExpenseAccount"
              label={t("systemSettings.pay.salary_expense_account")}
            />
            <TextField
              control={control}
              name="pay.contributionsExpenseAccount"
              label={t("systemSettings.pay.contributions_expense_account")}
            />
            <TextField
              control={control}
              name="pay.netPayAccount"
              label={t("systemSettings.pay.net_pay_account")}
            />
            <TextField
              control={control}
              name="pay.deductionsAccount"
              label={t("systemSettings.pay.deductions_account")}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {t("systemSettings.pay.accounts_help")}
          </p>
        </Section>

        <Section
          title={t("systemSettings.leave.title")}
          description={t("systemSettings.leave.description")}
        >
          <SwitchField
            control={control}
            name="leave.requireApproval"
            label={t("systemSettings.leave.require_approval")}
            description={t("systemSettings.leave.require_approval_description")}
            disabled={readOnly}
          />
          <SwitchField
            control={control}
            name="leave.separateDuties"
            label={t("systemSettings.leave.separate_duties")}
            description={t("systemSettings.leave.separate_duties_description")}
            disabled={readOnly}
          />
          <Controller
            control={control}
            name="leave.fareComponent"
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid || undefined}
                className="max-w-md"
              >
                <FieldLabel htmlFor="leave.fareComponent">
                  {t("systemSettings.leave.fare_component")}
                </FieldLabel>
                <ComboboxSelect
                  id="leave.fareComponent"
                  value={field.value}
                  disabled={readOnly}
                  options={[
                    {
                      value: "",
                      label: t("systemSettings.attendance.no_component"),
                    },
                    ...earnings.map((c) => ({ value: c.code, label: c.name })),
                  ]}
                  onValueChange={field.onChange}
                />
                <FieldDescription>
                  {t("systemSettings.leave.fare_component_help")}
                </FieldDescription>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </Section>

        <Section
          title={t("systemSettings.shifts.title")}
          description={t("systemSettings.shifts.description")}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              control={control}
              name="shifts.dailyRestHours"
              label={t("systemSettings.shifts.daily_rest_hours")}
              type="number"
              min={0}
              max={24}
            />
            <TextField
              control={control}
              name="shifts.maxConsecutiveDays"
              label={t("systemSettings.shifts.max_consecutive_days")}
              type="number"
              min={1}
              max={13}
            />
            <TextField
              control={control}
              name="shifts.maxShiftHours"
              label={t("systemSettings.shifts.max_shift_hours")}
              type="number"
              min={1}
              max={24}
            />
            <TextField
              control={control}
              name="shifts.nightStart"
              label={t("systemSettings.shifts.night_start")}
              type="time"
            />
            <TextField
              control={control}
              name="shifts.nightEnd"
              label={t("systemSettings.shifts.night_end")}
              type="time"
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {t("systemSettings.shifts.limits_help")}
          </p>
          <SwitchField
            control={control}
            name="shifts.requireSwapApproval"
            label={t("systemSettings.shifts.require_swap_approval")}
            description={t(
              "systemSettings.shifts.require_swap_approval_description"
            )}
            disabled={readOnly}
          />
          <SwitchField
            control={control}
            name="shifts.separateDuties"
            label={t("systemSettings.shifts.separate_duties")}
            description={t("systemSettings.shifts.separate_duties_description")}
            disabled={readOnly}
          />
        </Section>

        <Section
          title={t("systemSettings.attendance.title")}
          description={t("systemSettings.attendance.description")}
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <TextField
              control={control}
              name="attendance.dayStart"
              label={t("systemSettings.attendance.day_start")}
              type="time"
            />
            <TextField
              control={control}
              name="attendance.dayEnd"
              label={t("systemSettings.attendance.day_end")}
              type="time"
            />
            <TextField
              control={control}
              name="attendance.breakMinutes"
              label={t("systemSettings.attendance.break_minutes")}
              type="number"
              min={0}
              max={240}
            />
            <TextField
              control={control}
              name="attendance.graceMinutes"
              label={t("systemSettings.attendance.grace_minutes")}
              type="number"
              min={0}
              max={120}
            />
            <TextField
              control={control}
              name="attendance.maxOvertimeHours"
              label={t("systemSettings.attendance.max_overtime_hours")}
              type="number"
              min={0}
              max={400}
            />
            <TextField
              control={control}
              name="attendance.overtimeCycleDays"
              label={t("systemSettings.attendance.overtime_cycle_days")}
              type="number"
              min={1}
              max={62}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {(
              [
                ["attendance.ordinaryRate", "ordinary_rate"],
                ["attendance.nightRate", "night_rate"],
                ["attendance.restDayRate", "rest_day_rate"],
                ["attendance.holidayRate", "holiday_rate"],
              ] as const
            ).map(([name, key]) => (
              <TextField
                key={name}
                control={control}
                name={name}
                label={t(`systemSettings.attendance.${key}`)}
                type="number"
                min={100}
                max={500}
              />
            ))}
          </div>
          <Controller
            control={control}
            name="attendance.overtimeComponent"
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid || undefined}
                className="max-w-md"
              >
                <FieldLabel htmlFor="attendance.overtimeComponent">
                  {t("systemSettings.attendance.overtime_component")}
                </FieldLabel>
                <ComboboxSelect
                  id="attendance.overtimeComponent"
                  value={field.value}
                  disabled={readOnly}
                  options={[
                    {
                      value: "",
                      label: t("systemSettings.attendance.no_component"),
                    },
                    ...earnings.map((c) => ({ value: c.code, label: c.name })),
                  ]}
                  onValueChange={field.onChange}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <p className="text-sm text-muted-foreground">
            {t("systemSettings.attendance.limits_help")}
          </p>
          <SwitchField
            control={control}
            name="attendance.requireApproval"
            label={t("systemSettings.attendance.require_approval")}
            description={t(
              "systemSettings.attendance.require_approval_description"
            )}
            disabled={readOnly}
          />
          <SwitchField
            control={control}
            name="attendance.separateDuties"
            label={t("systemSettings.attendance.separate_duties")}
            description={t(
              "systemSettings.attendance.separate_duties_description"
            )}
            disabled={readOnly}
          />
        </Section>

        <Section
          title={t("systemSettings.exits.title")}
          description={t("systemSettings.exits.description")}
        >
          <SwitchField
            control={control}
            name="exits.requireApproval"
            label={t("systemSettings.exits.require_approval")}
            description={t("systemSettings.exits.require_approval_description")}
            disabled={readOnly}
          />
          <SwitchField
            control={control}
            name="exits.separateDuties"
            label={t("systemSettings.exits.separate_duties")}
            description={t("systemSettings.exits.separate_duties_description")}
            disabled={readOnly}
          />
          <TextareaField
            control={control}
            name="exits.clearanceItems"
            label={t("systemSettings.exits.clearance_items")}
            description={t("systemSettings.exits.clearance_items_description")}
            rows={8}
          />
          <h3 className="pt-2 text-sm font-semibold">
            {t("systemSettings.exits.final_pay")}
          </h3>
          <p className="text-sm text-muted-foreground">
            {t("systemSettings.exits.final_pay_description")}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <TextField
              control={control}
              name="exits.dailyRateDivisor"
              label={t("systemSettings.exits.daily_rate_divisor")}
              type="number"
              min={1}
              max={31}
            />
            <TextField
              control={control}
              name="exits.severanceDaysPerYear"
              label={t("systemSettings.exits.severance_days_per_year")}
              type="number"
              min={0}
              max={60}
            />
            <TextField
              control={control}
              name="exits.severanceMaxYears"
              label={t("systemSettings.exits.severance_max_years")}
              type="number"
              min={0}
              max={50}
            />
            <TextField
              control={control}
              name="exits.severanceMinMonths"
              label={t("systemSettings.exits.severance_min_months")}
              type="number"
              min={0}
              max={120}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {t("systemSettings.exits.daily_rate_help")}
          </p>
          {(
            [
              ["exits.severanceReasons", "severance_reasons"],
              ["exits.noticePayReasons", "notice_pay_reasons"],
              ["exits.noticeRecoveryReasons", "notice_recovery_reasons"],
            ] as const
          ).map(([name, key]) => (
            <Controller
              key={name}
              control={control}
              name={name}
              render={({ field }) => (
                <Field>
                  <FieldLabel>{t(`systemSettings.exits.${key}`)}</FieldLabel>
                  <FieldDescription>
                    {t(`systemSettings.exits.${key}_description`)}
                  </FieldDescription>
                  <div className="flex flex-wrap gap-2">
                    {SEPARATION_REASONS.map((reason) => {
                      const on = field.value.includes(reason)
                      return (
                        <Button
                          key={reason}
                          type="button"
                          size="sm"
                          variant={on ? "default" : "outline"}
                          aria-pressed={on}
                          disabled={readOnly}
                          onClick={() =>
                            field.onChange(
                              on
                                ? field.value.filter((v) => v !== reason)
                                : SEPARATION_REASONS.filter(
                                    (v) =>
                                      v === reason || field.value.includes(v)
                                  )
                            )
                          }
                        >
                          {t(`employees.values.${reason}`)}
                        </Button>
                      )
                    })}
                  </div>
                </Field>
              )}
            />
          ))}
          <SwitchField
            control={control}
            name="exits.recoverLoans"
            label={t("systemSettings.exits.recover_loans")}
            description={t("systemSettings.exits.recover_loans_description")}
            disabled={readOnly}
          />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(
              [
                ["exits.leavePayComponent", "leave_pay_component"],
                ["exits.noticePayComponent", "notice_pay_component"],
                ["exits.severanceComponent", "severance_component"],
              ] as const
            ).map(([name, key]) => (
              <Controller
                key={name}
                control={control}
                name={name}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid || undefined}>
                    <FieldLabel htmlFor={name}>
                      {t(`systemSettings.exits.${key}`)}
                    </FieldLabel>
                    <ComboboxSelect
                      id={name}
                      value={field.value}
                      disabled={readOnly}
                      options={[
                        {
                          value: "",
                          label: t("systemSettings.exits.no_component"),
                        },
                        ...earnings.map((c) => ({
                          value: c.code,
                          label: c.name,
                        })),
                      ]}
                      onValueChange={field.onChange}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            {t("systemSettings.exits.components_help")}
          </p>
        </Section>

        <Section
          title={t("systemSettings.calendar.title")}
          description={t("systemSettings.calendar.description")}
        >
          <Controller
            control={control}
            name="calendar.workingDays"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid || undefined}>
                <FieldLabel>
                  {t("systemSettings.calendar.working_days")}
                </FieldLabel>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => {
                    const on = field.value.includes(day)
                    return (
                      <Button
                        key={day}
                        type="button"
                        size="sm"
                        variant={on ? "default" : "outline"}
                        aria-pressed={on}
                        disabled={readOnly}
                        onClick={() =>
                          field.onChange(
                            on
                              ? field.value.filter((d) => d !== day)
                              : WEEKDAYS.filter(
                                  (d) => d === day || field.value.includes(d)
                                )
                          )
                        }
                      >
                        {t(`systemSettings.calendar.days.${day}`)}
                      </Button>
                    )
                  })}
                </div>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <TextField
            control={control}
            name="calendar.weeklyHours"
            label={t("systemSettings.calendar.weekly_hours")}
            type="number"
            min={1}
            max={45}
            className="sm:max-w-40"
          />
        </Section>
      </fieldset>

      <FieldError errors={[formState.errors.root]} />
    </form>
  )
}

export default SystemSettingsPage
