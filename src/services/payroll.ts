import { gql } from "./api"
import type { Paginated } from "./organisation"

/**
 * Pay components, statutory rate versions, employee pay items and the pay
 * preview. Mirrors backend/src/payroll.
 */

export const COMPONENT_KINDS = [
  "EARNING",
  "BENEFIT",
  "DEDUCTION",
  "EMPLOYER_CONTRIBUTION",
] as const
export type PayComponentKind = (typeof COMPONENT_KINDS)[number]

export const ELIGIBILITIES = [
  "ALL",
  "PENSION_SCHEME",
  "HESLB_BENEFICIARY",
  "ENROLLED",
] as const
export type Eligibility = (typeof ELIGIBILITIES)[number]

export const PENSION_SCHEMES = ["NSSF", "PSSSF", "OTHER"] as const

export const RATE_METHODS = ["PERCENTAGE", "FIXED", "BANDS"] as const
export type RateMethod = (typeof RATE_METHODS)[number]

export const PAY_BASES = [
  "BASIC",
  "GROSS",
  "TAXABLE",
  "PENSIONABLE",
  "WCF",
  "SDL",
] as const
export type PayBase = (typeof PAY_BASES)[number]

export type RateStatus = "DRAFT" | "PUBLISHED"

export type RateBand = { lowerBound: string; rate: string }

export type PayRate = {
  uniqueId: string
  version: number
  status: RateStatus
  effectiveFrom: string
  effectiveTo: string | null
  method: RateMethod
  base: PayBase
  employeeRate: string | null
  employerRate: string | null
  employeeAmount: string | null
  employerAmount: string | null
  minimumAmount: string | null
  maximumAmount: string | null
  minHeadcount: number | null
  bands: RateBand[]
  sourceReference: string | null
  note: string | null
  createdBy: string | null
  publishedBy: string | null
  publishedAt: string | null
}

export type PayComponent = {
  uniqueId: string
  code: string
  name: string
  kind: PayComponentKind
  isStatutory: boolean
  taxable: boolean
  pensionable: boolean
  wcfApplicable: boolean
  sdlApplicable: boolean
  taxDeductible: boolean
  eligibility: Eligibility
  pensionScheme: string | null
  calcOrder: number
  authority: string | null
  description: string | null
  expenseAccount: string | null
  liabilityAccount: string | null
  isActive: boolean
  rateCount: number
  itemCount: number
  allowanceCount: number
  /** The published rate in force today */
  rateOn: PayRate | null
}

export type PayComponentDetail = PayComponent & { rates: PayRate[] }

/** A component named on a pay item or contract allowance. */
export type PayComponentRef = {
  uniqueId: string
  code: string
  name: string
  kind: PayComponentKind
  isStatutory: boolean
}

export type PayComponentTemplate = {
  key: string
  name: string
  kind: PayComponentKind
  authority: string
  description: string
  eligibility: Eligibility
  pensionScheme: string | null
  method: RateMethod
  base: PayBase
  employeeRate: string | null
  employerRate: string | null
  minHeadcount: number | null
  bands: RateBand[]
  suggestedSource: string
  alreadyAdded: boolean
}

export type PayItem = {
  uniqueId: string
  component: PayComponentRef
  amount: string | null
  totalAmount: string | null
  /** Taken so far by posted pay runs */
  recovered: string
  reference: string | null
  startDate: string
  endDate: string | null
  note: string | null
}

export type LineSection = "EARNING" | "BENEFIT" | "DEDUCTION" | "EMPLOYER"

export type PayLine = {
  section: LineSection
  code: string | null
  name: string
  amount: string
  baseKind: PayBase | null
  base: string | null
  rate: string | null
  method: RateMethod | null
  version: number | null
  limited: boolean
}

export type PayWarningCode =
  | "NO_CONTRACT"
  | "FREQUENCY_NOT_MONTHLY"
  | "OTHER_CURRENCY"
  | "UNMAPPED_ALLOWANCE"
  | "NO_PENSION_SCHEME"
  | "NO_PENSION_NUMBER"
  | "NO_TIN"
  | "NO_BANK_ACCOUNT"
  | "NEGATIVE_NET"
  | "NO_RATE"
  | "NET_CHANGE"
  | "LOAN_FINAL_INSTALMENT"
  | "UNPAID_LEAVE"
  | "DAILY_PAY"
  | "INCOMPLETE_DAYS"

export type PayWarning = { code: PayWarningCode; subject: string | null }

export type PayPreview = {
  employeeUniqueId: string
  employeeNumber: string
  employeeName: string
  positionTitle: string | null
  contractNumber: string | null
  period: string
  periodStart: string
  periodEnd: string
  currency: string
  daysPaid: number
  daysInPeriod: number
  lines: PayLine[]
  bases: {
    basic: string
    gross: string
    taxableEarnings: string
    taxable: string
    pensionable: string
    wcf: string
    sdl: string
  }
  gross: string
  totalDeductions: string
  net: string
  employerContributions: string
  employerCost: string
  warnings: PayWarning[]
}

/** What one component came to across a month. */
export type PayComponentTotal = {
  section: LineSection
  code: string
  name: string
  amount: string
  /** Employees it applied to */
  count: number
}

export type PayRegister = {
  period: string
  periodStart: string
  periodEnd: string
  currency: string
  headcount: number
  gross: string
  totalDeductions: string
  net: string
  employerContributions: string
  employerCost: string
  components: PayComponentTotal[]
  warnings: PayWarning[]
  rows: PayPreview[]
}

/** Code of the basic salary line, which has no component. */
export const BASIC_CODE = "BASIC"

const RATE_FIELDS = `uniqueId version status effectiveFrom effectiveTo method base
  employeeRate employerRate employeeAmount employerAmount minimumAmount
  maximumAmount minHeadcount bands { lowerBound rate } sourceReference note
  createdBy publishedBy publishedAt`

const COMPONENT_FIELDS = `uniqueId code name kind isStatutory taxable pensionable
  wcfApplicable sdlApplicable taxDeductible eligibility pensionScheme calcOrder
  authority description expenseAccount liabilityAccount isActive rateCount itemCount
  allowanceCount
  rateOn { ${RATE_FIELDS} }`

const PAGE_FIELDS = `total page limit totalPages hasNextPage hasPrevPage`

const ITEM_FIELDS = `uniqueId component { uniqueId code name kind isStatutory }
  amount totalAmount recovered reference startDate endDate note`

const PREVIEW_FIELDS = `employeeUniqueId employeeNumber employeeName positionTitle
  contractNumber period periodStart periodEnd currency daysPaid daysInPeriod
  lines { section code name amount baseKind base rate method version limited }
  bases { basic gross taxableEarnings taxable pensionable wcf sdl }
  gross totalDeductions net employerContributions employerCost
  warnings { code subject }`

type Result = { message: string }

async function run(
  document: string,
  key: string,
  variables: Record<string, unknown>
): Promise<string> {
  const data = await gql<Record<string, Result>>(document, variables)
  return data[key].message
}

export type PayComponentFilter = {
  search?: string
  kind?: PayComponentKind
  isStatutory?: boolean
  isActive?: boolean
}

export async function fetchPayComponents(
  filter: PayComponentFilter,
  pagination: { page?: number; limit?: number }
): Promise<Paginated<PayComponent>> {
  const data = await gql<{ getPayComponents: Paginated<PayComponent> }>(
    `query GetPayComponents($filter: PayComponentFilterInput, $pagination: PaginationInput) {
      getPayComponents(filter: $filter, pagination: $pagination) {
        data { ${COMPONENT_FIELDS} }
        ${PAGE_FIELDS}
      }
    }`,
    { filter, pagination }
  )
  return data.getPayComponents
}

export async function fetchPayComponent(
  uniqueId: string
): Promise<PayComponentDetail> {
  const data = await gql<{ getPayComponent: PayComponentDetail }>(
    `query GetPayComponent($uniqueId: String!) {
      getPayComponent(uniqueId: $uniqueId) {
        ${COMPONENT_FIELDS}
        rates { ${RATE_FIELDS} }
      }
    }`,
    { uniqueId }
  )
  return data.getPayComponent
}

/** Active components for pickers, optionally of some kinds only. */
export async function fetchPayComponentOptions(
  kinds?: PayComponentKind[]
): Promise<PayComponent[]> {
  const data = await gql<{ getPayComponentOptions: PayComponent[] }>(
    `query GetPayComponentOptions($kinds: [PayComponentKind!]) {
      getPayComponentOptions(kinds: $kinds) { ${COMPONENT_FIELDS} }
    }`,
    { kinds }
  )
  return data.getPayComponentOptions
}

export async function fetchPayComponentTemplates(): Promise<
  PayComponentTemplate[]
> {
  const data = await gql<{ getPayComponentTemplates: PayComponentTemplate[] }>(
    `query GetPayComponentTemplates {
      getPayComponentTemplates {
        key name kind authority description eligibility pensionScheme method
        base employeeRate employerRate minHeadcount bands { lowerBound rate }
        suggestedSource alreadyAdded
      }
    }`
  )
  return data.getPayComponentTemplates
}

export type PayComponentInput = {
  name: string
  kind: PayComponentKind
  isStatutory: boolean
  taxable: boolean
  pensionable: boolean
  wcfApplicable: boolean
  sdlApplicable: boolean
  taxDeductible: boolean
  eligibility: Eligibility
  pensionScheme: string | null
  calcOrder: number
  authority: string | null
  description: string | null
  expenseAccount: string | null
  liabilityAccount: string | null
}

export const createPayComponent = (input: PayComponentInput) =>
  run(
    `mutation CreatePayComponent($input: CreatePayComponentInput!) {
      createPayComponent(input: $input) { message }
    }`,
    "createPayComponent",
    { input }
  )

export const updatePayComponent = (
  input: Partial<PayComponentInput> & { uniqueId: string; isActive?: boolean }
) =>
  run(
    `mutation UpdatePayComponent($input: UpdatePayComponentInput!) {
      updatePayComponent(input: $input) { message }
    }`,
    "updatePayComponent",
    { input }
  )

export const deletePayComponent = (uniqueId: string) =>
  run(
    `mutation DeletePayComponent($uniqueId: String!) {
      deletePayComponent(uniqueId: $uniqueId) { message }
    }`,
    "deletePayComponent",
    { uniqueId }
  )

export const addPayComponentFromTemplate = (
  key: string,
  effectiveFrom: string
) =>
  run(
    `mutation AddPayComponentFromTemplate($key: String!, $effectiveFrom: Date!) {
      addPayComponentFromTemplate(key: $key, effectiveFrom: $effectiveFrom) { message }
    }`,
    "addPayComponentFromTemplate",
    { key, effectiveFrom }
  )

export type PayRateInput = {
  effectiveFrom: string
  method: RateMethod
  base: PayBase
  employeeRate: string | null
  employerRate: string | null
  employeeAmount: string | null
  employerAmount: string | null
  minimumAmount: string | null
  maximumAmount: string | null
  minHeadcount: number | null
  bands: RateBand[] | null
  sourceReference: string | null
  note: string | null
}

export const createPayRate = (componentUniqueId: string, input: PayRateInput) =>
  run(
    `mutation CreatePayRate($componentUniqueId: String!, $input: PayRateInput!) {
      createPayRate(componentUniqueId: $componentUniqueId, input: $input) { message }
    }`,
    "createPayRate",
    { componentUniqueId, input }
  )

export const updatePayRate = (uniqueId: string, input: PayRateInput) =>
  run(
    `mutation UpdatePayRate($uniqueId: String!, $input: PayRateInput!) {
      updatePayRate(uniqueId: $uniqueId, input: $input) { message }
    }`,
    "updatePayRate",
    { uniqueId, input }
  )

export const deletePayRate = (uniqueId: string) =>
  run(
    `mutation DeletePayRate($uniqueId: String!) {
      deletePayRate(uniqueId: $uniqueId) { message }
    }`,
    "deletePayRate",
    { uniqueId }
  )

export const publishPayRate = (uniqueId: string) =>
  run(
    `mutation PublishPayRate($uniqueId: String!) {
      publishPayRate(uniqueId: $uniqueId) { message }
    }`,
    "publishPayRate",
    { uniqueId }
  )

export async function fetchEmployeePayItems(
  employeeUniqueId: string,
  includeEnded = false
): Promise<PayItem[]> {
  const data = await gql<{ getEmployeePayItems: PayItem[] }>(
    `query GetEmployeePayItems($employeeUniqueId: String!, $includeEnded: Boolean) {
      getEmployeePayItems(employeeUniqueId: $employeeUniqueId, includeEnded: $includeEnded) {
        ${ITEM_FIELDS}
      }
    }`,
    { employeeUniqueId, includeEnded }
  )
  return data.getEmployeePayItems
}

export type PayItemInput = {
  amount: string | null
  totalAmount: string | null
  reference: string | null
  startDate: string
  endDate: string | null
  note: string | null
}

export const createPayItem = (
  input: PayItemInput & { employeeUniqueId: string; componentUniqueId: string }
) =>
  run(
    `mutation CreatePayItem($input: CreatePayItemInput!) {
      createPayItem(input: $input) { message }
    }`,
    "createPayItem",
    { input }
  )

export const updatePayItem = (input: PayItemInput & { uniqueId: string }) =>
  run(
    `mutation UpdatePayItem($input: UpdatePayItemInput!) {
      updatePayItem(input: $input) { message }
    }`,
    "updatePayItem",
    { input }
  )

export const deletePayItem = (uniqueId: string) =>
  run(
    `mutation DeletePayItem($uniqueId: String!) {
      deletePayItem(uniqueId: $uniqueId) { message }
    }`,
    "deletePayItem",
    { uniqueId }
  )

export async function fetchPayPreview(
  employeeUniqueId: string,
  period: string
): Promise<PayPreview | null> {
  const data = await gql<{ previewPay: PayPreview | null }>(
    `query PreviewPay($employeeUniqueId: String!, $period: String!) {
      previewPay(employeeUniqueId: $employeeUniqueId, period: $period) {
        ${PREVIEW_FIELDS}
      }
    }`,
    { employeeUniqueId, period }
  )
  return data.previewPay
}

export async function fetchPayRegister(period: string): Promise<PayRegister> {
  const data = await gql<{ previewPayRegister: PayRegister }>(
    `query PreviewPayRegister($period: String!) {
      previewPayRegister(period: $period) {
        period periodStart periodEnd currency headcount gross totalDeductions
        net employerContributions employerCost
        components { section code name amount count }
        warnings { code subject }
        rows { ${PREVIEW_FIELDS} }
      }
    }`,
    { period }
  )
  return data.previewPayRegister
}

/** This month as YYYY-MM, in local time. */
export function currentPeriod(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
}

export const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
