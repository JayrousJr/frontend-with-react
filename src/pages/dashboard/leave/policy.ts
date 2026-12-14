import { todayIso } from "@/lib/format"
import type { EmploymentType, Gender } from "@/services/employees"
import type {
  AccrualMethod,
  DayBasis,
  LeaveCycle,
  LeavePolicy,
  LeavePolicyInput,
} from "@/services/leave"
import type { Jurisdiction } from "@/services/settings"

/** The form's values: numbers as typed, "" for none. */
export type PolicyDraft = {
  effectiveFrom: string
  jurisdiction: Jurisdiction | ""
  employmentTypes: EmploymentType[]
  gender: Gender | ""
  statutoryDays: string
  entitlementDays: string
  legalConfirmed: boolean
  cycle: LeaveCycle
  cycleMonths: string
  accrual: AccrualMethod
  dayBasis: DayBasis
  eligibilityMonths: string
  payPercent: string
  reducedAfterDays: string
  reducedPayPercent: string
  maxBalance: string
  carryForwardDays: string
  allowNegative: boolean
  documentAfterDays: string
  maxDaysPerRequest: string
  encashable: boolean
  note: string
}

/** "3.00" shows as "3". */
const s = (v: string | number | null | undefined) =>
  v === null || v === undefined || v === ""
    ? ""
    : Number.isNaN(Number(v))
      ? String(v)
      : String(Number(v))

/** A new version starts from the latest one, from today. */
export function draftFrom(
  policy: LeavePolicy | undefined,
  fresh: boolean
): PolicyDraft {
  return {
    effectiveFrom: fresh || !policy ? todayIso() : policy.effectiveFrom,
    jurisdiction: policy?.jurisdiction ?? "",
    employmentTypes: policy?.employmentTypes ?? [],
    gender: policy?.gender ?? "",
    statutoryDays: s(policy?.statutoryDays),
    entitlementDays: s(policy?.entitlementDays),
    legalConfirmed: policy?.legalConfirmed ?? false,
    cycle: policy?.cycle ?? "HIRE_ANNIVERSARY",
    cycleMonths: s(policy?.cycleMonths ?? 12),
    accrual: policy?.accrual ?? "UPFRONT",
    dayBasis: policy?.dayBasis ?? "WORKING_DAYS",
    eligibilityMonths: s(policy?.eligibilityMonths ?? 0),
    payPercent: s(policy?.payPercent ?? 100),
    reducedAfterDays: s(policy?.reducedAfterDays),
    reducedPayPercent: s(policy?.reducedPayPercent),
    maxBalance: s(policy?.maxBalance),
    carryForwardDays: s(policy?.carryForwardDays),
    allowNegative: policy?.allowNegative ?? false,
    documentAfterDays: s(policy?.documentAfterDays),
    maxDaysPerRequest: s(policy?.maxDaysPerRequest),
    encashable: policy?.encashable ?? false,
    note: fresh ? "" : (policy?.note ?? ""),
  }
}

const n = (v: string) => (v.trim() === "" ? null : v.trim())

export function toInput(d: PolicyDraft, statutory: boolean): LeavePolicyInput {
  return {
    effectiveFrom: d.effectiveFrom,
    jurisdiction: d.jurisdiction || null,
    employmentTypes: d.employmentTypes,
    gender: d.gender || null,
    statutoryDays: statutory ? n(d.statutoryDays) : null,
    entitlementDays: n(d.entitlementDays),
    legalConfirmed: d.legalConfirmed,
    cycle: d.cycle,
    cycleMonths: Number(d.cycleMonths) || 12,
    accrual: d.cycle === "PER_REQUEST" ? "UPFRONT" : d.accrual,
    dayBasis: d.dayBasis,
    eligibilityMonths: Number(d.eligibilityMonths) || 0,
    payPercent: n(d.payPercent) ?? "100",
    reducedAfterDays: n(d.reducedAfterDays),
    reducedPayPercent: n(d.reducedPayPercent),
    maxBalance: n(d.maxBalance),
    carryForwardDays: n(d.carryForwardDays),
    allowNegative: d.allowNegative,
    documentAfterDays: n(d.documentAfterDays),
    maxDaysPerRequest: n(d.maxDaysPerRequest),
    encashable: d.encashable,
    note: n(d.note),
  }
}
