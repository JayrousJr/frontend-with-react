import { useTranslation } from "react-i18next"
import {
  type Control,
  type FieldValues,
  type Path,
  useController,
  useWatch,
} from "react-hook-form"
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"
import { useSettings } from "@/context/settings-context"
import { useAuthenticatedImage } from "@/hooks/use-authenticated-image"
import { isHexColor, readableOn } from "@/lib/brand"
import {
  HEADER_FIELDS,
  LOGO_HEIGHT_MM,
  type HeaderField,
} from "@/services/settings"

/** A colour swatch with its `#rrggbb` value beside it. */
export function ColorField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
}: {
  control: Control<T>
  name: Path<T>
  label: string
  description?: string
  disabled?: boolean
}) {
  const { field, fieldState } = useController({ control, name })
  const value = String(field.value ?? "")
  return (
    <Field data-invalid={fieldState.invalid || undefined}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={label}
          value={isHexColor(value) ? value : "#000000"}
          onChange={(e) => field.onChange(e.target.value)}
          disabled={disabled}
          className="size-9 shrink-0 cursor-pointer rounded-md border bg-transparent p-0.5 disabled:cursor-not-allowed"
        />
        <Input
          id={name}
          value={value}
          onChange={(e) => field.onChange(e.target.value.trim())}
          onBlur={field.onBlur}
          maxLength={7}
          placeholder="#e65909"
          className="w-32 font-mono"
          aria-invalid={fieldState.invalid || undefined}
          disabled={disabled}
        />
      </div>
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={[fieldState.error]} />
    </Field>
  )
}

/**
 * Which organisation details go in the document header, and in what order.
 * Ticked details come first, in print order; the arrows move them.
 */
/** Logo height on PDFs, in millimetres; the preview follows it. */
export function LogoHeightField<T extends FieldValues>({
  control,
  name,
  disabled,
}: {
  control: Control<T>
  name: Path<T>
  disabled?: boolean
}) {
  const { t } = useTranslation()
  const { field } = useController({ control, name })
  const value = Number(field.value) || 13
  return (
    <Field>
      <div className="flex items-center justify-between gap-4">
        <FieldLabel htmlFor="logo-height">
          {t("systemSettings.documents.logo_height")}
        </FieldLabel>
        <span className="text-sm text-muted-foreground tabular-nums">
          {t("systemSettings.documents.logo_height_value", { mm: value })}
        </span>
      </div>
      <Slider
        id="logo-height"
        min={LOGO_HEIGHT_MM[0]}
        max={LOGO_HEIGHT_MM[1]}
        step={1}
        value={[value]}
        disabled={disabled}
        onValueChange={([mm]) => field.onChange(mm)}
        aria-label={t("systemSettings.documents.logo_height")}
      />
      <FieldDescription>
        {t("systemSettings.documents.logo_height_help")}
      </FieldDescription>
    </Field>
  )
}

export function HeaderFieldsPicker<T extends FieldValues>({
  control,
  name,
  disabled,
}: {
  control: Control<T>
  name: Path<T>
  disabled?: boolean
}) {
  const { t } = useTranslation()
  const { field } = useController({ control, name })
  const chosen = (field.value ?? []) as HeaderField[]
  const rest = HEADER_FIELDS.filter((f) => !chosen.includes(f))

  const move = (index: number, by: number) => {
    const next = [...chosen]
    const [item] = next.splice(index, 1)
    next.splice(index + by, 0, item)
    field.onChange(next)
  }
  const toggle = (value: HeaderField, on: boolean) =>
    field.onChange(on ? [...chosen, value] : chosen.filter((f) => f !== value))

  const row = (value: HeaderField, index: number | null) => (
    <li
      key={value}
      className="flex items-center gap-3 border-b px-3 py-1.5 last:border-b-0"
    >
      <Checkbox
        id={`header-${value}`}
        checked={index !== null}
        onCheckedChange={(on) => toggle(value, on === true)}
        disabled={disabled}
      />
      <label
        htmlFor={`header-${value}`}
        className="min-w-0 flex-1 truncate text-sm"
      >
        {t(`systemSettings.documents.fields.${value}`)}
      </label>
      {index !== null && (
        <span className="flex gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("systemSettings.documents.move_up")}
            disabled={disabled || index === 0}
            onClick={() => move(index, -1)}
          >
            <ArrowUpIcon />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("systemSettings.documents.move_down")}
            disabled={disabled || index === chosen.length - 1}
            onClick={() => move(index, 1)}
          >
            <ArrowDownIcon />
          </Button>
        </span>
      )}
    </li>
  )

  return (
    <Field>
      <FieldLabel>{t("systemSettings.documents.header_fields")}</FieldLabel>
      <FieldDescription>
        {t("systemSettings.documents.header_fields_help")}
      </FieldDescription>
      <ul className="rounded-md border">
        {chosen.map((value, i) => row(value, i))}
        {rest.map((value) => row(value, null))}
      </ul>
    </Field>
  )
}

type PreviewValues = {
  organisation: {
    legalName: string
    tradingName: string
    registrationNumber: string
    tin: string
    vrn: string
    phone: string
    email: string
    postalAddress: string
    physicalAddress: string
  }
  branding: { primaryColor: string; accentColor: string }
  documents: { headerFields: HeaderField[]; logoHeight: number }
}

/**
 * The header as the server draws it on PDFs (backend/src/documents), from
 * the values in the form, so a change shows before it is saved.
 */
export function HeaderPreview<T extends FieldValues>({
  control,
}: {
  control: Control<T>
}) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const values = useWatch({ control }) as unknown as PreviewValues
  const o = values.organisation
  const fields = values.documents?.headerFields ?? []
  // Millimetres to points, as the PDF draws it.
  const logoPoints = ((values.documents?.logoHeight || 13) * 72) / 25.4
  const primary = isHexColor(values.branding?.primaryColor ?? "")
    ? values.branding.primaryColor
    : settings.primaryColor
  const accent = isHexColor(values.branding?.accentColor ?? "")
    ? values.branding.accentColor
    : settings.accentColor
  const logo = useAuthenticatedImage(
    fields.includes("LOGO") && settings.logoUri
      ? `/files/download/${settings.logoUri}`
      : null
  )

  // Same order and rules as Letterhead::lines on the server.
  const lines: { text: string; strong?: boolean }[] = []
  const split = (v: string) =>
    v
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .forEach((text) => lines.push({ text }))
  let taxDone = false
  for (const f of fields) {
    switch (f) {
      case "LEGAL_NAME":
        if (o.legalName)
          lines.push({ text: o.legalName.toUpperCase(), strong: true })
        break
      case "TRADING_NAME":
        split(o.tradingName ?? "")
        break
      case "POSTAL_ADDRESS":
        split(o.postalAddress ?? "")
        break
      case "PHYSICAL_ADDRESS":
        split(o.physicalAddress ?? "")
        break
      case "PHONE":
        if (o.phone)
          lines.push({
            text: t("systemSettings.documents.preview.phone", {
              value: o.phone,
            }),
          })
        break
      case "EMAIL":
        if (o.email) lines.push({ text: o.email })
        break
      case "REGISTRATION_NUMBER":
        if (o.registrationNumber)
          lines.push({
            text: t("systemSettings.documents.preview.registration", {
              value: o.registrationNumber,
            }),
          })
        break
      case "TIN":
      case "VRN": {
        if (taxDone) break
        taxDone = true
        const parts = fields
          .filter((x) => x === "TIN" || x === "VRN")
          .map((x) =>
            x === "TIN"
              ? o.tin && `TIN ${o.tin}`
              : o.vrn && `VRN ${o.vrn.toUpperCase()}`
          )
          .filter(Boolean)
        if (parts.length) lines.push({ text: parts.join(" · ") })
        break
      }
    }
  }

  return (
    <Field>
      <FieldLabel>{t("systemSettings.documents.preview.title")}</FieldLabel>
      <div className="overflow-x-auto rounded-md border bg-muted/40 p-3 sm:p-5">
        {/* A4 width scaled down; the proportions follow the PDF. */}
        <div className="@container mx-auto max-w-3xl min-w-[34rem] bg-white p-8 text-black shadow-sm">
          {/* Logo at the top right; the title block sits level with the
              middle of the details under it, as on the PDF. */}
          {logo && (
            <div className="flex justify-end">
              <img
                src={logo}
                alt=""
                className="mb-1 max-w-[42%] object-contain"
                // 100cqw is the page's text width, 495 points on the PDF.
                style={{ height: `calc(${logoPoints} * 100cqw / 495)` }}
              />
            </div>
          )}
          <div className="flex items-center justify-between gap-6">
            <div className="min-w-0">
              <p
                className="text-2xl leading-tight font-bold uppercase"
                style={{ color: primary }}
              >
                {t("systemSettings.documents.preview.document_title")}
              </p>
              <p className="mt-0.5 text-sm">
                {t("systemSettings.documents.preview.person")}
              </p>
              <p
                className="mt-1 text-[11px] font-bold uppercase"
                style={{ color: primary }}
              >
                {t("systemSettings.documents.preview.status")}
              </p>
            </div>
            <div className="flex max-w-[42%] shrink-0 flex-col items-end text-right">
              {lines.map((line, i) => (
                <p
                  key={i}
                  className={
                    line.strong ? "text-[11px] font-bold" : "text-[10px]"
                  }
                  style={line.strong ? { color: primary } : undefined}
                >
                  {line.text}
                </p>
              ))}
            </div>
          </div>
          <div className="relative mt-3 h-1">
            <div
              className="absolute inset-x-0 top-px h-0.5"
              style={{ backgroundColor: primary }}
            />
            <div
              className="absolute top-0 left-0 h-1 w-[15%]"
              style={{ backgroundColor: accent }}
            />
          </div>
          <div className="mt-5 space-y-1.5" aria-hidden>
            <div className="h-2 w-3/4 rounded-sm bg-[#eee]" />
            <div className="h-2 w-2/3 rounded-sm bg-[#eee]" />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span>{t("systemSettings.documents.preview.app")}</span>
          <span
            className="rounded-md px-3 py-1.5 text-sm font-medium"
            style={{ backgroundColor: primary, color: readableOn(primary) }}
          >
            {t("actions.save")}
          </span>
        </div>
      </div>
    </Field>
  )
}
