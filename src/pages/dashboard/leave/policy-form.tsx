import { useTranslation } from "react-i18next"

import { ComboboxSelect } from "@/components/ui/combobox-select"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldSet,
  FieldLegend,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { EMPLOYMENT_TYPES, GENDERS, type Gender } from "@/services/employees"
import {
  ACCRUAL_METHODS,
  DAY_BASES,
  LEAVE_CYCLES,
  type AccrualMethod,
  type DayBasis,
  type LeaveCycle,
} from "@/services/leave"
import { JURISDICTIONS, type Jurisdiction } from "@/services/settings"
import type { PolicyDraft } from "./policy"

function NumberField({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string
  label: string
  hint?: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  )
}

function Toggle({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string
  label: string
  hint?: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <Field orientation="horizontal">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {hint && <FieldDescription>{hint}</FieldDescription>}
      </FieldContent>
    </Field>
  )
}

/** Every policy field, grouped: who it covers, how much, pay, and limits. */
export function PolicyFields({
  draft,
  onChange,
  statutory,
}: {
  draft: PolicyDraft
  onChange: (next: PolicyDraft) => void
  statutory: boolean
}) {
  const { t } = useTranslation()
  const set = <K extends keyof PolicyDraft>(key: K, value: PolicyDraft[K]) =>
    onChange({ ...draft, [key]: value })
  const p = "leave.policy"
  const any = { value: "", label: t(`${p}.any`) }

  return (
    <>
      <FieldSet>
        <FieldLegend>{t(`${p}.groups.scope`)}</FieldLegend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="policy-from">
              {t(`${p}.effectiveFrom`)}
            </FieldLabel>
            <Input
              id="policy-from"
              type="date"
              value={draft.effectiveFrom}
              onChange={(e) => set("effectiveFrom", e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="policy-jurisdiction">
              {t(`${p}.jurisdiction`)}
            </FieldLabel>
            <ComboboxSelect
              id="policy-jurisdiction"
              className="w-full"
              searchable={false}
              options={[
                { value: "", label: t(`${p}.both_jurisdictions`) },
                ...JURISDICTIONS.map((j) => ({
                  value: j,
                  label: t(`systemSettings.organisation.jurisdictions.${j}`),
                })),
              ]}
              value={draft.jurisdiction}
              onValueChange={(v) => set("jurisdiction", v as Jurisdiction | "")}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="policy-gender">{t(`${p}.gender`)}</FieldLabel>
            <ComboboxSelect
              id="policy-gender"
              className="w-full"
              searchable={false}
              options={[
                any,
                ...GENDERS.map((g) => ({
                  value: g,
                  label: t(`employees.values.${g}`),
                })),
              ]}
              value={draft.gender}
              onValueChange={(v) => set("gender", v as Gender | "")}
            />
          </Field>
          <Field>
            <FieldLabel>{t(`${p}.employmentTypes`)}</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {EMPLOYMENT_TYPES.map((type) => {
                const on = draft.employmentTypes.includes(type)
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      set(
                        "employmentTypes",
                        on
                          ? draft.employmentTypes.filter((x) => x !== type)
                          : [...draft.employmentTypes, type]
                      )
                    }
                    className={
                      on
                        ? "rounded-md border border-primary bg-primary px-2 py-1 text-xs text-primary-foreground"
                        : "rounded-md border px-2 py-1 text-xs hover:bg-muted"
                    }
                  >
                    {t(`employees.values.${type}`)}
                  </button>
                )
              })}
            </div>
            <FieldDescription>
              {t(`${p}.employmentTypes_hint`)}
            </FieldDescription>
          </Field>
        </div>
      </FieldSet>

      <FieldSet>
        <FieldLegend>{t(`${p}.groups.entitlement`)}</FieldLegend>
        <div className="grid gap-4 sm:grid-cols-2">
          {statutory && (
            <NumberField
              id="policy-statutory"
              label={t(`${p}.statutoryDays`)}
              hint={t(`${p}.statutoryDays_hint`)}
              value={draft.statutoryDays}
              onChange={(v) => set("statutoryDays", v)}
            />
          )}
          <NumberField
            id="policy-days"
            label={t(`${p}.entitlementDays`)}
            hint={t(`${p}.entitlementDays_hint`)}
            value={draft.entitlementDays}
            onChange={(v) => set("entitlementDays", v)}
          />
          <Field>
            <FieldLabel htmlFor="policy-cycle">{t(`${p}.cycle`)}</FieldLabel>
            <ComboboxSelect
              id="policy-cycle"
              className="w-full"
              searchable={false}
              options={LEAVE_CYCLES.map((c) => ({
                value: c,
                label: t(`leave.cycles.${c}`),
              }))}
              value={draft.cycle}
              onValueChange={(v) => set("cycle", v as LeaveCycle)}
            />
          </Field>
          {draft.cycle !== "PER_REQUEST" && (
            <NumberField
              id="policy-months"
              label={t(`${p}.cycleMonths`)}
              value={draft.cycleMonths}
              onChange={(v) => set("cycleMonths", v)}
            />
          )}
          {draft.cycle !== "PER_REQUEST" && (
            <Field>
              <FieldLabel htmlFor="policy-accrual">
                {t(`${p}.accrual`)}
              </FieldLabel>
              <ComboboxSelect
                id="policy-accrual"
                className="w-full"
                searchable={false}
                options={ACCRUAL_METHODS.map((a) => ({
                  value: a,
                  label: t(`leave.accruals.${a}`),
                }))}
                value={draft.accrual}
                onValueChange={(v) => set("accrual", v as AccrualMethod)}
              />
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="policy-basis">{t(`${p}.dayBasis`)}</FieldLabel>
            <ComboboxSelect
              id="policy-basis"
              className="w-full"
              searchable={false}
              options={DAY_BASES.map((b) => ({
                value: b,
                label: t(`leave.bases.${b}`),
              }))}
              value={draft.dayBasis}
              onValueChange={(v) => set("dayBasis", v as DayBasis)}
            />
          </Field>
          <NumberField
            id="policy-eligibility"
            label={t(`${p}.eligibilityMonths`)}
            hint={t(`${p}.eligibilityMonths_hint`)}
            value={draft.eligibilityMonths}
            onChange={(v) => set("eligibilityMonths", v)}
          />
        </div>
      </FieldSet>

      <FieldSet>
        <FieldLegend>{t(`${p}.groups.pay`)}</FieldLegend>
        <div className="grid gap-4 sm:grid-cols-3">
          <NumberField
            id="policy-pay"
            label={t(`${p}.payPercent`)}
            value={draft.payPercent}
            onChange={(v) => set("payPercent", v)}
          />
          <NumberField
            id="policy-reduced-after"
            label={t(`${p}.reducedAfterDays`)}
            value={draft.reducedAfterDays}
            onChange={(v) => set("reducedAfterDays", v)}
          />
          <NumberField
            id="policy-reduced-pay"
            label={t(`${p}.reducedPayPercent`)}
            value={draft.reducedPayPercent}
            onChange={(v) => set("reducedPayPercent", v)}
          />
        </div>
        <FieldDescription>{t(`${p}.reduced_hint`)}</FieldDescription>
      </FieldSet>

      <FieldSet>
        <FieldLegend>{t(`${p}.groups.limits`)}</FieldLegend>
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            id="policy-carry"
            label={t(`${p}.carryForwardDays`)}
            hint={t(`${p}.carryForwardDays_hint`)}
            value={draft.carryForwardDays}
            onChange={(v) => set("carryForwardDays", v)}
          />
          <NumberField
            id="policy-max-balance"
            label={t(`${p}.maxBalance`)}
            value={draft.maxBalance}
            onChange={(v) => set("maxBalance", v)}
          />
          <NumberField
            id="policy-max-request"
            label={t(`${p}.maxDaysPerRequest`)}
            value={draft.maxDaysPerRequest}
            onChange={(v) => set("maxDaysPerRequest", v)}
          />
          <NumberField
            id="policy-document"
            label={t(`${p}.documentAfterDays`)}
            hint={t(`${p}.documentAfterDays_hint`)}
            value={draft.documentAfterDays}
            onChange={(v) => set("documentAfterDays", v)}
          />
        </div>
        <Toggle
          id="policy-negative"
          label={t(`${p}.allowNegative`)}
          checked={draft.allowNegative}
          onChange={(v) => set("allowNegative", v)}
        />
        <Toggle
          id="policy-encash"
          label={t(`${p}.encashable`)}
          checked={draft.encashable}
          onChange={(v) => set("encashable", v)}
        />
      </FieldSet>

      <FieldSet>
        <FieldLegend>{t(`${p}.groups.law`)}</FieldLegend>
        <Toggle
          id="policy-confirmed"
          label={t(`${p}.legalConfirmed`)}
          hint={t(`${p}.legalConfirmed_hint`)}
          checked={draft.legalConfirmed}
          onChange={(v) => set("legalConfirmed", v)}
        />
        <Field>
          <FieldLabel htmlFor="policy-note">{t(`${p}.note`)}</FieldLabel>
          <Textarea
            id="policy-note"
            rows={2}
            maxLength={1000}
            value={draft.note}
            onChange={(e) => set("note", e.target.value)}
          />
          <FieldDescription>{t(`${p}.note_hint`)}</FieldDescription>
        </Field>
      </FieldSet>
    </>
  )
}
