import { useMemo } from "react"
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
  JURISDICTIONS,
  ORG_CLASSIFICATIONS,
  WEEKDAYS,
  updateSettings,
  type OrganisationSettings,
  type fetchSettings,
  type Settings,
} from "@/services/settings"

/** Mirrors the limits in backend/src/settings.rs; the server checks again. */
function createSchema(t: TFunction) {
  const whole = (min: number, max: number) =>
    z.coerce
      .number<string | number>()
      .int(t("systemSettings.errors.whole_number"))
      .min(min, t("systemSettings.errors.between", { min, max }))
      .max(max, t("systemSettings.errors.between", { min, max }))

  const optional = (max: number) =>
    z.string().trim().max(max, t("systemSettings.errors.too_long", { max }))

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
      phone: optional(30),
      email: z.union([z.literal(""), z.email(t("validation.email"))]),
      postalAddress: optional(300),
      physicalAddress: optional(300),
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
    calendar: { ...settings.calendar },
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
  "organisation.legalName",
  "organisation.tradingName",
  "organisation.registrationNumber",
  "organisation.tin",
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
  "calendar.workingDays",
  "calendar.weeklyHours",
] as const

const SystemSettingsPage = () => {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { refresh } = useSettings()
  const loaded = useLoaderData() as Awaited<ReturnType<typeof fetchSettings>>
  const canManage = hasPermission(user, PERMISSIONS.SETTINGS.MANAGE)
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
    <form
      className="mx-auto w-full max-w-3xl space-y-6"
      onSubmit={form.handleSubmit(onSubmit)}
    >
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
          <div className="grid gap-4 sm:grid-cols-2">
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
