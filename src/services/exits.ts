import { gql } from "./api"
import type { EmployeeRef, SeparationReason } from "./employees"
import type { NamedRef, Paginated } from "./organisation"

/** Employee exits (PRD §15). Mirrors backend/src/exits. */

type PaginationInput = { page?: number; limit?: number }

export const EXIT_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "COMPLETED",
  "CANCELLED",
] as const
export type ExitStatus = (typeof EXIT_STATUSES)[number]

export type ClearanceStatus = "PENDING" | "CLEARED" | "WAIVED"

export type ExitAction =
  | "CREATED"
  | "SUBMITTED"
  | "APPROVED"
  | "RETURNED"
  | "WITHDRAWN"
  | "COMPLETED"
  | "CANCELLED"
  | "REVERSED"

export type ClearanceItem = {
  uniqueId: string
  name: string
  status: ClearanceStatus
  note: string | null
  doneBy: string | null
  doneAt: string | null
}

export type ExitEvent = {
  action: ExitAction
  fromStatus: ExitStatus | null
  toStatus: ExitStatus
  note: string | null
  actor: string | null
  at: string
}

export type ExitFlags = {
  canEdit: boolean
  canSubmit: boolean
  canApprove: boolean
  canReturn: boolean
  canWithdraw: boolean
  canClear: boolean
  canComplete: boolean
  canCancel: boolean
  canRecordInterview: boolean
  canIssueCertificate: boolean
}

export type ExitSummary = ExitFlags & {
  uniqueId: string
  status: ExitStatus
  reason: SeparationReason
  employee: EmployeeRef
  position: NamedRef | null
  orgUnit: NamedRef | null
  noticeDate: string | null
  lastWorkingDay: string
  noticeShortfallDays: number | null
  clearanceTotal: number
  clearanceOpen: number
}

export type Exit = ExitSummary & {
  employmentUniqueId: string
  hireDate: string
  requiredNoticeDays: number | null
  noticeGivenDays: number | null
  note: string | null
  preparedBy: string | null
  preparedAt: string
  submittedAt: string | null
  approvedBy: string | null
  approvedAt: string | null
  completedBy: string | null
  completedAt: string | null
  interviewDate: string | null
  interviewedBy: string | null
  interviewNotes: string | null
  eligibleForRehire: boolean | null
  certificateIssuedOn: string | null
  certificateShowsReason: boolean
  clearance: ClearanceItem[]
  history: ExitEvent[]
}

const EXIT_FLAGS = `canEdit canSubmit canApprove canReturn canWithdraw canClear canComplete
  canCancel canRecordInterview canIssueCertificate`

const EXIT_SUMMARY_FIELDS = `uniqueId status reason
  employee { uniqueId employeeNumber fullName }
  position { uniqueId code name } orgUnit { uniqueId code name }
  noticeDate lastWorkingDay noticeShortfallDays clearanceTotal clearanceOpen ${EXIT_FLAGS}`

const EXIT_FIELDS = `${EXIT_SUMMARY_FIELDS} employmentUniqueId hireDate requiredNoticeDays
  noticeGivenDays note preparedBy preparedAt submittedAt approvedBy approvedAt
  completedBy completedAt interviewDate interviewedBy interviewNotes eligibleForRehire
  certificateIssuedOn certificateShowsReason
  clearance { uniqueId name status note doneBy doneAt }
  history { action fromStatus toStatus note actor at }`

const EXIT_PAGE_FIELDS = `total page limit totalPages hasNextPage hasPrevPage`

export type ExitFilter = {
  search?: string
  status?: ExitStatus
  reason?: SeparationReason
  employeeUniqueId?: string
  open?: boolean
  awaitingMe?: boolean
}

export async function fetchExits(
  filter: ExitFilter,
  pagination: PaginationInput
): Promise<Paginated<ExitSummary>> {
  const data = await gql<{ getExits: Paginated<ExitSummary> }>(
    `query GetExits($filter: ExitFilterInput, $pagination: PaginationInput) {
      getExits(filter: $filter, pagination: $pagination) {
        data { ${EXIT_SUMMARY_FIELDS} }
        ${EXIT_PAGE_FIELDS}
      }
    }`,
    { filter, pagination }
  )
  return data.getExits
}

export async function fetchExit(uniqueId: string): Promise<Exit> {
  const data = await gql<{ getExit: Exit }>(
    `query GetExit($uniqueId: String!) {
      getExit(uniqueId: $uniqueId) { ${EXIT_FIELDS} }
    }`,
    { uniqueId }
  )
  return data.getExit
}

export async function fetchEmployeeExits(
  employeeUniqueId: string
): Promise<ExitSummary[]> {
  const data = await gql<{ getEmployeeExits: ExitSummary[] }>(
    `query GetEmployeeExits($employeeUniqueId: String!) {
      getEmployeeExits(employeeUniqueId: $employeeUniqueId) { ${EXIT_SUMMARY_FIELDS} }
    }`,
    { employeeUniqueId }
  )
  return data.getEmployeeExits
}

export type ExitDefaults = {
  hireDate: string
  requiredNoticeDays: number
  contractEndDate: string | null
  retirementDate: string | null
  openExitUniqueId: string | null
}

export async function fetchExitDefaults(
  employeeUniqueId: string
): Promise<ExitDefaults> {
  const data = await gql<{ getExitDefaults: ExitDefaults }>(
    `query GetExitDefaults($employeeUniqueId: String!) {
      getExitDefaults(employeeUniqueId: $employeeUniqueId) {
        hireDate requiredNoticeDays contractEndDate retirementDate openExitUniqueId
      }
    }`,
    { employeeUniqueId }
  )
  return data.getExitDefaults
}

export type ExitCertificate = {
  employerName: string
  employerAddress: string | null
  employee: EmployeeRef
  hireDate: string
  lastWorkingDay: string
  positions: {
    title: string
    orgUnit: string
    from: string
    to: string | null
  }[]
  reason: SeparationReason | null
  issuedOn: string
}

export async function fetchExitCertificate(
  uniqueId: string
): Promise<ExitCertificate> {
  const data = await gql<{ getExitCertificate: ExitCertificate }>(
    `query GetExitCertificate($uniqueId: String!) {
      getExitCertificate(uniqueId: $uniqueId) {
        employerName employerAddress employee { uniqueId employeeNumber fullName }
        hireDate lastWorkingDay positions { title orgUnit from to } reason issuedOn
      }
    }`,
    { uniqueId }
  )
  return data.getExitCertificate
}

export type ExitInput = {
  reason: SeparationReason
  noticeDate: string | null
  lastWorkingDay: string
  note: string | null
}

type Saved = { message: string; data: { uniqueId: string } }

export async function createExit(
  employeeUniqueId: string,
  exit: ExitInput
): Promise<Saved> {
  const data = await gql<{ createExit: Saved }>(
    `mutation CreateExit($input: CreateExitInput!) {
      createExit(input: $input) { message data { uniqueId } }
    }`,
    { input: { employeeUniqueId, exit } }
  )
  return data.createExit
}

export async function updateExit(
  uniqueId: string,
  exit: ExitInput
): Promise<Saved> {
  const data = await gql<{ updateExit: Saved }>(
    `mutation UpdateExit($input: UpdateExitInput!) {
      updateExit(input: $input) { message data { uniqueId } }
    }`,
    { input: { uniqueId, exit } }
  )
  return data.updateExit
}

export async function deleteExit(uniqueId: string): Promise<string> {
  const data = await gql<{ deleteExit: { message: string } }>(
    `mutation DeleteExit($uniqueId: String!) {
      deleteExit(uniqueId: $uniqueId) { message }
    }`,
    { uniqueId }
  )
  return data.deleteExit.message
}

/** The workflow steps that take an exit and a note. */
export const EXIT_STEPS = [
  "submit",
  "approve",
  "return",
  "withdraw",
  "complete",
  "cancel",
] as const
export type ExitStep = (typeof EXIT_STEPS)[number]

/** Steps that refuse an empty note. */
export const EXIT_STEPS_NEEDING_NOTE: readonly ExitStep[] = ["return", "cancel"]

const STEP_DOCUMENTS: Record<ExitStep, string> = {
  submit: `mutation SubmitExit($uniqueId: String!, $note: String) {
    submitExit(uniqueId: $uniqueId, note: $note) { message }
  }`,
  approve: `mutation ApproveExit($uniqueId: String!, $note: String) {
    approveExit(uniqueId: $uniqueId, note: $note) { message }
  }`,
  return: `mutation ReturnExit($uniqueId: String!, $note: String!) {
    returnExit(uniqueId: $uniqueId, note: $note) { message }
  }`,
  withdraw: `mutation WithdrawExit($uniqueId: String!, $note: String) {
    withdrawExit(uniqueId: $uniqueId, note: $note) { message }
  }`,
  complete: `mutation CompleteExit($uniqueId: String!, $note: String) {
    completeExit(uniqueId: $uniqueId, note: $note) { message }
  }`,
  cancel: `mutation CancelExit($uniqueId: String!, $note: String!) {
    cancelExit(uniqueId: $uniqueId, note: $note) { message }
  }`,
}

export async function runExitStep(
  step: ExitStep,
  uniqueId: string,
  note: string | null
): Promise<string> {
  const data = await gql<Record<string, { message: string }>>(
    STEP_DOCUMENTS[step],
    {
      uniqueId,
      note: note ?? (EXIT_STEPS_NEEDING_NOTE.includes(step) ? "" : null),
    }
  )
  return data[`${step}Exit`].message
}

export async function setClearanceItem(input: {
  uniqueId: string
  status: ClearanceStatus
  note?: string | null
}): Promise<string> {
  const data = await gql<{ setClearanceItem: { message: string } }>(
    `mutation SetClearanceItem($input: ClearanceItemInput!) {
      setClearanceItem(input: $input) { message }
    }`,
    { input }
  )
  return data.setClearanceItem.message
}

export async function addClearanceItem(
  exitUniqueId: string,
  name: string
): Promise<string> {
  const data = await gql<{ addClearanceItem: { message: string } }>(
    `mutation AddClearanceItem($exitUniqueId: String!, $name: String!) {
      addClearanceItem(exitUniqueId: $exitUniqueId, name: $name) { message }
    }`,
    { exitUniqueId, name }
  )
  return data.addClearanceItem.message
}

export async function deleteClearanceItem(uniqueId: string): Promise<string> {
  const data = await gql<{ deleteClearanceItem: { message: string } }>(
    `mutation DeleteClearanceItem($uniqueId: String!) {
      deleteClearanceItem(uniqueId: $uniqueId) { message }
    }`,
    { uniqueId }
  )
  return data.deleteClearanceItem.message
}

export async function recordExitInterview(input: {
  uniqueId: string
  interviewDate: string
  interviewedBy: string | null
  notes: string | null
  eligibleForRehire: boolean | null
}): Promise<string> {
  const data = await gql<{ recordExitInterview: { message: string } }>(
    `mutation RecordExitInterview($input: ExitInterviewInput!) {
      recordExitInterview(input: $input) { message }
    }`,
    { input }
  )
  return data.recordExitInterview.message
}

export async function issueExitCertificate(
  uniqueId: string,
  showReason: boolean
): Promise<string> {
  const data = await gql<{ issueExitCertificate: { message: string } }>(
    `mutation IssueExitCertificate($uniqueId: String!, $showReason: Boolean!) {
      issueExitCertificate(uniqueId: $uniqueId, showReason: $showReason) { message }
    }`,
    { uniqueId, showReason }
  )
  return data.issueExitCertificate.message
}
