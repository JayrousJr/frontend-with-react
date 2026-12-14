import { gql } from "./api"
import type { EmployeeRef, EmploymentType } from "./employees"
import type { NamedRef, Paginated } from "./organisation"
import type { DocumentRef } from "./records"
import type { SalaryGradeRef } from "./salary-scales"

/**
 * Employment contracts (PRD §5). Mirrors backend/src/contracts. Amounts are
 * decimal strings, e.g. "1250000.00", so they are never rounded on the way.
 */

type PaginationInput = { page?: number; limit?: number }

export const CONTRACT_STATUSES = [
  "DRAFT",
  "IN_REVIEW",
  "PENDING_APPROVAL",
  "APPROVED",
  "ISSUED",
  "SIGNED",
  "ACTIVE",
  "SUPERSEDED",
  "EXPIRED",
  "TERMINATED",
  "CANCELLED",
] as const
export type ContractStatus = (typeof CONTRACT_STATUSES)[number]

export const PAY_FREQUENCIES = ["MONTHLY", "WEEKLY", "DAILY", "HOURLY"] as const
export type PayFrequency = (typeof PAY_FREQUENCIES)[number]

export type ContractAction =
  | "CREATED"
  | "AMENDED"
  | "SUBMITTED"
  | "REVIEWED"
  | "RETURNED"
  | "WITHDRAWN"
  | "APPROVED"
  | "ISSUED"
  | "SIGNED"
  | "ACTIVATED"
  | "SUPERSEDED"
  | "EXPIRED"
  | "TERMINATED"
  | "RESTORED"
  | "CANCELLED"

export type Allowance = {
  name: string
  /** Null for a benefit in kind */
  amount: string | null
  note: string | null
  /** The pay component that says how payroll taxes it */
  component: {
    uniqueId: string
    code: string
    name: string
    kind: "EARNING" | "BENEFIT" | "DEDUCTION" | "EMPLOYER_CONTRIBUTION"
  } | null
}

export type ContractEvent = {
  action: ContractAction
  fromStatus: ContractStatus | null
  toStatus: ContractStatus
  note: string | null
  /** Null when the daily job made the change */
  actor: string | null
  at: string
}

export type ContractVersion = {
  uniqueId: string
  version: number
  status: ContractStatus
  startDate: string
  amendmentReason: string | null
  createdAt: string
}

export type ContractSummary = {
  uniqueId: string
  contractNumber: string
  version: number
  status: ContractStatus
  contractType: EmploymentType
  employee: EmployeeRef
  position: NamedRef
  orgUnit: NamedRef
  startDate: string
  endDate: string | null
  basicSalary: string
  currency: string
  payFrequency: PayFrequency
  daysToExpiry: number | null
  isLatestVersion: boolean
  /** Empty for ungraded pay */
  salaryGrade: SalaryGradeRef | null
  /** The step on a stepped scale */
  salaryStep: number | null
}

export type ContractFlags = {
  canEdit: boolean
  canSubmit: boolean
  canReview: boolean
  canApprove: boolean
  canReturn: boolean
  canWithdraw: boolean
  canIssue: boolean
  canSign: boolean
  canCancel: boolean
  canAmend: boolean
}

export type Contract = ContractSummary &
  ContractFlags & {
    employmentUniqueId: string
    employerName: string
    weeklyHours: string | null
    workingSchedule: string | null
    probationMonths: number | null
    noticePeriodDays: number | null
    governingFramework: string
    otherTerms: string | null
    amendmentReason: string | null
    preparedBy: string | null
    preparedAt: string
    submittedAt: string | null
    reviewedBy: string | null
    reviewedAt: string | null
    approvedBy: string | null
    approvedAt: string | null
    issuedBy: string | null
    issuedAt: string | null
    signedOn: string | null
    document: DocumentRef | null
    endedOn: string | null
    endNote: string | null
    allowances: Allowance[]
  }

export type ContractDetail = Contract & {
  history: ContractEvent[]
  versions: ContractVersion[]
}

const FLAGS = `canEdit canSubmit canReview canApprove canReturn canWithdraw canIssue
  canSign canCancel canAmend`

const SUMMARY_FIELDS = `uniqueId contractNumber version status contractType
  employee { uniqueId employeeNumber fullName }
  position { uniqueId code name } orgUnit { uniqueId code name }
  startDate endDate basicSalary currency payFrequency daysToExpiry isLatestVersion
  salaryGrade { uniqueId name scaleCode scaleName } salaryStep`

const CONTRACT_FIELDS = `${SUMMARY_FIELDS} ${FLAGS}
  employmentUniqueId employerName weeklyHours workingSchedule probationMonths
  noticePeriodDays governingFramework otherTerms amendmentReason
  preparedBy preparedAt submittedAt reviewedBy reviewedAt approvedBy approvedAt
  issuedBy issuedAt signedOn document { uniqueId title } endedOn endNote
  allowances { name amount note component { uniqueId code name kind } }`

const PAGE_FIELDS = `total page limit totalPages hasNextPage hasPrevPage`

export type ContractFilter = {
  search?: string
  status?: ContractStatus
  contractType?: EmploymentType
  employeeUniqueId?: string
  expiringWithinDays?: number
  awaitingMe?: boolean
  includeHistory?: boolean
}

export async function fetchContracts(
  filter: ContractFilter,
  pagination: PaginationInput
): Promise<Paginated<ContractSummary & ContractFlags>> {
  const data = await gql<{
    getContracts: Paginated<ContractSummary & ContractFlags>
  }>(
    `query GetContracts($filter: ContractFilterInput, $pagination: PaginationInput) {
      getContracts(filter: $filter, pagination: $pagination) {
        data { ${SUMMARY_FIELDS} ${FLAGS} }
        ${PAGE_FIELDS}
      }
    }`,
    { filter, pagination }
  )
  return data.getContracts
}

export async function fetchContract(uniqueId: string): Promise<ContractDetail> {
  const data = await gql<{ getContract: ContractDetail }>(
    `query GetContract($uniqueId: String!) {
      getContract(uniqueId: $uniqueId) {
        ${CONTRACT_FIELDS}
        history { action fromStatus toStatus note actor at }
        versions { uniqueId version status startDate amendmentReason createdAt }
      }
    }`,
    { uniqueId }
  )
  return data.getContract
}

export async function fetchEmployeeContracts(
  employeeUniqueId: string
): Promise<(ContractSummary & ContractFlags)[]> {
  const data = await gql<{
    getEmployeeContracts: (ContractSummary & ContractFlags)[]
  }>(
    `query GetEmployeeContracts($employeeUniqueId: String!) {
      getEmployeeContracts(employeeUniqueId: $employeeUniqueId) {
        ${SUMMARY_FIELDS} ${FLAGS}
      }
    }`,
    { employeeUniqueId }
  )
  return data.getEmployeeContracts
}

export type ContractDefaults = {
  employerName: string
  employmentType: EmploymentType
  position: NamedRef | null
  /** The grade the position is established at */
  salaryGrade: SalaryGradeRef | null
  useGrades: boolean
  allowUngraded: boolean
  startDate: string
  currency: string
  weeklyHours: number
  noticePeriodDays: number
  governingFramework: string
  allowedTypes: EmploymentType[]
  typesNeedingEndDate: EmploymentType[]
  maxProbationMonths: number
  maxFixedTermMonths: number
  currentContractUniqueId: string | null
}

export async function fetchContractDefaults(
  employeeUniqueId: string
): Promise<ContractDefaults> {
  const data = await gql<{ getContractDefaults: ContractDefaults }>(
    `query GetContractDefaults($employeeUniqueId: String!) {
      getContractDefaults(employeeUniqueId: $employeeUniqueId) {
        employerName employmentType position { uniqueId code name }
        salaryGrade { uniqueId name scaleCode scaleName } useGrades allowUngraded
        startDate currency
        weeklyHours noticePeriodDays governingFramework allowedTypes typesNeedingEndDate
        maxProbationMonths maxFixedTermMonths currentContractUniqueId
      }
    }`,
    { employeeUniqueId }
  )
  return data.getContractDefaults
}

export type AllowanceInput = {
  name: string
  amount?: string | null
  note?: string | null
  componentUniqueId?: string | null
}

export type ContractTermsInput = {
  contractType: EmploymentType
  positionUniqueId: string
  startDate: string
  endDate?: string | null
  /** Required for ungraded pay and banded grades; a stepped grade sets it */
  basicSalary?: string | null
  salaryGradeUniqueId?: string | null
  salaryStep?: number | null
  currency?: string | null
  payFrequency?: PayFrequency | null
  weeklyHours?: string | null
  workingSchedule?: string | null
  probationMonths?: number | null
  noticePeriodDays?: number | null
  employerName?: string | null
  governingFramework?: string | null
  otherTerms?: string | null
  amendmentReason?: string | null
  allowances?: AllowanceInput[]
}

type Saved = { message: string; data: { uniqueId: string } }

export async function createContract(
  employeeUniqueId: string,
  terms: ContractTermsInput
): Promise<Saved> {
  const data = await gql<{ createContract: Saved }>(
    `mutation CreateContract($input: CreateContractInput!) {
      createContract(input: $input) { message data { uniqueId } }
    }`,
    { input: { employeeUniqueId, terms } }
  )
  return data.createContract
}

export async function updateContract(
  uniqueId: string,
  terms: ContractTermsInput
): Promise<Saved> {
  const data = await gql<{ updateContract: Saved }>(
    `mutation UpdateContract($input: UpdateContractInput!) {
      updateContract(input: $input) { message data { uniqueId } }
    }`,
    { input: { uniqueId, terms } }
  )
  return data.updateContract
}

export async function deleteContract(uniqueId: string): Promise<string> {
  const data = await gql<{ deleteContract: { message: string } }>(
    `mutation DeleteContract($uniqueId: String!) {
      deleteContract(uniqueId: $uniqueId) { message }
    }`,
    { uniqueId }
  )
  return data.deleteContract.message
}

export async function amendContract(
  uniqueId: string,
  reason: string
): Promise<Saved> {
  const data = await gql<{ amendContract: Saved }>(
    `mutation AmendContract($uniqueId: String!, $reason: String!) {
      amendContract(uniqueId: $uniqueId, reason: $reason) { message data { uniqueId } }
    }`,
    { uniqueId, reason }
  )
  return data.amendContract
}

/** The workflow steps that take a contract and a note. */
export const CONTRACT_STEPS = [
  "submit",
  "review",
  "approve",
  "return",
  "withdraw",
  "issue",
  "cancel",
] as const
export type ContractStep = (typeof CONTRACT_STEPS)[number]

/** Steps that refuse an empty note. */
export const STEPS_NEEDING_NOTE: readonly ContractStep[] = ["return", "cancel"]

const STEP_DOCUMENTS: Record<ContractStep, string> = {
  submit: `mutation SubmitContract($uniqueId: String!, $note: String) {
    submitContract(uniqueId: $uniqueId, note: $note) { message }
  }`,
  review: `mutation ReviewContract($uniqueId: String!, $note: String) {
    reviewContract(uniqueId: $uniqueId, note: $note) { message }
  }`,
  approve: `mutation ApproveContract($uniqueId: String!, $note: String) {
    approveContract(uniqueId: $uniqueId, note: $note) { message }
  }`,
  return: `mutation ReturnContract($uniqueId: String!, $note: String!) {
    returnContract(uniqueId: $uniqueId, note: $note) { message }
  }`,
  withdraw: `mutation WithdrawContract($uniqueId: String!, $note: String) {
    withdrawContract(uniqueId: $uniqueId, note: $note) { message }
  }`,
  issue: `mutation IssueContract($uniqueId: String!, $note: String) {
    issueContract(uniqueId: $uniqueId, note: $note) { message }
  }`,
  cancel: `mutation CancelContract($uniqueId: String!, $note: String!) {
    cancelContract(uniqueId: $uniqueId, note: $note) { message }
  }`,
}

export async function runContractStep(
  step: ContractStep,
  uniqueId: string,
  note: string | null
): Promise<string> {
  const key = `${step}Contract`
  const data = await gql<Record<string, { message: string }>>(
    STEP_DOCUMENTS[step],
    { uniqueId, note: note ?? (STEPS_NEEDING_NOTE.includes(step) ? "" : null) }
  )
  return data[key].message
}

export async function signContract(input: {
  uniqueId: string
  signedOn: string
  documentUniqueId?: string | null
  note?: string | null
}): Promise<string> {
  const data = await gql<{ signContract: { message: string } }>(
    `mutation SignContract($input: SignContractInput!) {
      signContract(input: $input) { message }
    }`,
    { input }
  )
  return data.signContract.message
}

/** Statuses a contract can still be worked on in, for badges. */
export const IN_PREPARATION: readonly ContractStatus[] = [
  "DRAFT",
  "IN_REVIEW",
  "PENDING_APPROVAL",
  "APPROVED",
  "ISSUED",
]
