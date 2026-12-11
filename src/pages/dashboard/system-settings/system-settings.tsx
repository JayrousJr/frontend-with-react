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
import { GraphQLRequestError } from "@/services/api"
import {
  updateSettings,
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

  return z.object({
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
  })
}

type Schema = ReturnType<typeof createSchema>
type FormInput = z.input<Schema>
type FormOutput = z.output<Schema>

function toFormValues(settings: Settings): FormInput {
  return {
    general: {
      appName: settings.general.appName,
      supportEmail: settings.general.supportEmail ?? "",
    },
    localisation: { ...settings.localisation },
    security: { ...settings.security },
    retention: { ...settings.retention },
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
      const saved = await updateSettings({
        ...values,
        general: {
          appName: values.general.appName,
          supportEmail: values.general.supportEmail || null,
        },
      })
      form.reset(toFormValues(saved.data))
      await refresh()
      toast.success(saved.message)
    } catch (err) {
      const fields =
        err instanceof GraphQLRequestError
          ? (err.errors[0]?.extensions?.errors ?? [])
          : []
      for (const { field, messages } of fields) {
        form.setError(field as FieldPath<FormInput>, {
          message: messages.join(" "),
        })
      }
      if (fields.length === 0) {
        toast.error(err instanceof Error ? err.message : t("general_error"))
      }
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
      </fieldset>

      <FieldError errors={[formState.errors.root]} />
    </form>
  )
}

export default SystemSettingsPage
