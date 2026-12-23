import { api, gql } from "./api"
import type { EmployeeRef, EmploymentType, Gender } from "./employees"
import type { Paginated } from "./organisation"
import type { Jurisdiction } from "./settings"

/** Leave types, policies, requests and balances (PRD §10.2). Mirrors backend/src/leave. */

type PaginationInput = { page?: number; limit?: number }
type Result = { message: string }

async function run(
  document: string,
  key: string,
  variables: Record<string, unknown>
): Promise<string> {
  const data = await gql<Record<string, Result>>(document, variables)
  return data[key].message
}

const PAGE_FIELDS = `total page limit totalPages hasNextPage hasPrevPage`

export const LEAVE_CATEGORIES = [
  "ANNUAL",
  "SICK",
  "MATERNITY",
  "PATERNITY",
  "FAMILY",
  "COMPASSIONATE",
  "STUDY",
  "UNPAID",
  "SPECIAL",
  "OTHER",
] as const
export type LeaveCategory = (typeof LEAVE_CATEGORIES)[number]

export const LEAVE_CYCLES = [
  "CALENDAR_YEAR",
  "HIRE_ANNIVERSARY",
  "PER_REQUEST",
] as const
export type LeaveCycle = (typeof LEAVE_CYCLES)[number]

export const ACCRUAL_METHODS = ["UPFRONT", "MONTHLY"] as const
export type AccrualMethod = (typeof ACCRUAL_METHODS)[number]

export const DAY_BASES = ["WORKING_DAYS", "CALENDAR_DAYS"] as const
export type DayBasis = (typeof DAY_BASES)[number]

export const LEAVE_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const
export type LeaveStatus = (typeof LEAVE_STATUSES)[number]

export type LeaveAction =
  | "CREATED"
  | "UPDATED"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED"
  | "DOCUMENT_ADDED"
  | "DOCUMENT_REMOVED"
  | "DOCUMENT_VERIFIED"

export const ADJUSTMENT_KINDS = ["OPENING", "ADJUSTMENT", "ENCASHMENT"] as const
export type AdjustmentKind = (typeof ADJUSTMENT_KINDS)[number]

// ---------------------------------------------------------------------------
// Types and policies

export type LeavePolicy = {
  uniqueId: string
  effectiveFrom: string
  jurisdiction: Jurisdiction | null
  employmentTypes: EmploymentType[]
  gender: Gender | null
  statutoryDays: string | null
  entitlementDays: string | null
  legalConfirmed: boolean
  cycle: LeaveCycle
  cycleMonths: number
  accrual: AccrualMethod
  dayBasis: DayBasis
  eligibilityMonths: number
  payPercent: string
  reducedAfterDays: string | null
  reducedPayPercent: string | null
  maxBalance: string | null
  carryForwardDays: string | null
  allowNegative: boolean
  documentAfterDays: string | null
  maxDaysPerRequest: string | null
  encashable: boolean
  note: string | null
  updatedAt: string
}

export type LeaveType = {
  uniqueId: string
  code: string
  name: string
  category: LeaveCategory
  statutory: boolean
  description: string | null
  isActive: boolean
  /** Approved leave pays the return fare home */
  paysFare: boolean
  policies: LeavePolicy[]
}

const POLICY_FIELDS = `uniqueId effectiveFrom jurisdiction employmentTypes gender
  statutoryDays entitlementDays legalConfirmed cycle cycleMonths accrual dayBasis
  eligibilityMonths payPercent reducedAfterDays reducedPayPercent maxBalance
  carryForwardDays allowNegative documentAfterDays maxDaysPerRequest encashable
  note updatedAt`

const TYPE_FIELDS = `uniqueId code name category statutory description isActive paysFare
  policies { ${POLICY_FIELDS} }`

export async function fetchLeaveTypes(
  includeInactive = false
): Promise<LeaveType[]> {
  const data = await gql<{ getLeaveTypes: LeaveType[] }>(
    `query GetLeaveTypes($includeInactive: Boolean) {
      getLeaveTypes(includeInactive: $includeInactive) { ${TYPE_FIELDS} }
    }`,
    { includeInactive }
  )
  return data.getLeaveTypes
}

export type LeavePolicyInput = Omit<LeavePolicy, "uniqueId" | "updatedAt">

export const createLeaveType = (input: {
  name: string
  category: LeaveCategory
  description: string | null
  paysFare?: boolean
  policy: LeavePolicyInput
}) =>
  run(
    `mutation CreateLeaveType($input: CreateLeaveTypeInput!) {
      createLeaveType(input: $input) { message }
    }`,
    "createLeaveType",
    { input }
  )

export const updateLeaveType = (input: {
  uniqueId: string
  name?: string
  description?: string | null
  isActive?: boolean
  paysFare?: boolean
}) =>
  run(
    `mutation UpdateLeaveType($input: UpdateLeaveTypeInput!) {
      updateLeaveType(input: $input) { message }
    }`,
    "updateLeaveType",
    { input }
  )

export const deleteLeaveType = (uniqueId: string) =>
  run(
    `mutation DeleteLeaveType($uniqueId: String!) {
      deleteLeaveType(uniqueId: $uniqueId) { message }
    }`,
    "deleteLeaveType",
    { uniqueId }
  )

export const addLeavePolicy = (
  leaveTypeUniqueId: string,
  input: LeavePolicyInput
) =>
  run(
    `mutation AddLeavePolicy($leaveTypeUniqueId: String!, $input: LeavePolicyInput!) {
      addLeavePolicy(leaveTypeUniqueId: $leaveTypeUniqueId, input: $input) { message }
    }`,
    "addLeavePolicy",
    { leaveTypeUniqueId, input }
  )

export const updateLeavePolicy = (uniqueId: string, input: LeavePolicyInput) =>
  run(
    `mutation UpdateLeavePolicy($uniqueId: String!, $input: LeavePolicyInput!) {
      updateLeavePolicy(uniqueId: $uniqueId, input: $input) { message }
    }`,
    "updateLeavePolicy",
    { uniqueId, input }
  )

export const deleteLeavePolicy = (uniqueId: string) =>
  run(
    `mutation DeleteLeavePolicy($uniqueId: String!) {
      deleteLeavePolicy(uniqueId: $uniqueId) { message }
    }`,
    "deleteLeavePolicy",
    { uniqueId }
  )

// ---------------------------------------------------------------------------
// Requests

export type LeaveTypeRef = {
  uniqueId: string
  code: string
  name: string
  category: LeaveCategory
}

export type LeaveEvent = {
  action: LeaveAction
  fromStatus: LeaveStatus | null
  toStatus: LeaveStatus
  note: string | null
  actor: string | null
  createdAt: string
}

export type LeaveDocument = {
  filename: string
  mimeType: string
  size: number
  verifiedBy: string | null
  verifiedAt: string | null
}

export type LeaveRequest = {
  uniqueId: string
  number: string
  employee: EmployeeRef
  unitName: string | null
  positionTitle: string | null
  leaveType: LeaveTypeRef
  startDate: string
  endDate: string
  startHalf: boolean
  endHalf: boolean
  days: string
  reason: string | null
  status: LeaveStatus
  payPercent: string | null
  reducedFrom: string | null
  reducedPercent: string | null
  document: LeaveDocument | null
  documentRequired: boolean
  preparedBy: string | null
  createdAt: string
  decidedBy: string | null
  decidedAt: string | null
  decisionNote: string | null
  /** Return fare, worked out on approval */
  fareAmount: string | null
  fareOutcome: FareOutcome | null
  /** "Ilala → Mbeya" */
  fareRoute: string | null
  canEdit: boolean
  canDecide: boolean
  canCancel: boolean
  history: LeaveEvent[]
}

export type FareOutcome =
  "PAID" | "NO_HOME_WARD" | "NO_WORK_LOCATION" | "NO_FARE" | "NO_COMPONENT"

const REQUEST_FIELDS = `uniqueId number employee { uniqueId employeeNumber fullName }
  unitName positionTitle leaveType { uniqueId code name category }
  startDate endDate startHalf endHalf days reason status payPercent reducedFrom
  reducedPercent document { filename mimeType size verifiedBy verifiedAt }
  documentRequired preparedBy createdAt decidedBy decidedAt decisionNote
  fareAmount fareOutcome fareRoute canEdit canDecide canCancel`

export type LeaveFilter = {
  search?: string
  status?: LeaveStatus
  leaveTypeUniqueId?: string
  employeeUniqueId?: string
  from?: string
  to?: string
  awaitingMe?: boolean
}

export async function fetchLeaveRequests(
  filter: LeaveFilter,
  pagination: PaginationInput
): Promise<Paginated<LeaveRequest>> {
  const data = await gql<{ getLeaveRequests: Paginated<LeaveRequest> }>(
    `query GetLeaveRequests($filter: LeaveRequestFilterInput, $pagination: PaginationInput) {
      getLeaveRequests(filter: $filter, pagination: $pagination) {
        data { ${REQUEST_FIELDS} } ${PAGE_FIELDS}
      }
    }`,
    { filter, pagination }
  )
  return data.getLeaveRequests
}

export async function fetchLeaveRequest(
  uniqueId: string
): Promise<LeaveRequest> {
  const data = await gql<{ getLeaveRequest: LeaveRequest }>(
    `query GetLeaveRequest($uniqueId: String!) {
      getLeaveRequest(uniqueId: $uniqueId) {
        ${REQUEST_FIELDS}
        history { action fromStatus toStatus note actor createdAt }
      }
    }`,
    { uniqueId }
  )
  return data.getLeaveRequest
}

export type LeaveRequestInput = {
  employeeUniqueId: string
  leaveTypeUniqueId: string
  startDate: string
  endDate: string
  startHalf: boolean
  endHalf: boolean
  reason: string | null
}

export type LeavePreview = {
  days: string
  dayBasis: DayBasis
  tracked: boolean
  available: string | null
  after: string | null
  overLimit: boolean
  documentRequired: boolean
  payPercent: string
  legalConfirmed: boolean
}

export async function previewLeaveRequest(
  input: LeaveRequestInput,
  exceptUniqueId?: string
): Promise<LeavePreview> {
  const data = await gql<{ previewLeaveRequest: LeavePreview }>(
    `query PreviewLeaveRequest($input: LeaveRequestInput!, $exceptUniqueId: String) {
      previewLeaveRequest(input: $input, exceptUniqueId: $exceptUniqueId) {
        days dayBasis tracked available after overLimit documentRequired
        payPercent legalConfirmed
      }
    }`,
    { input, exceptUniqueId }
  )
  return data.previewLeaveRequest
}

type SavedRequest = { message: string; data: { uniqueId: string } }

export async function createLeaveRequest(
  input: LeaveRequestInput
): Promise<SavedRequest> {
  const data = await gql<{ createLeaveRequest: SavedRequest }>(
    `mutation CreateLeaveRequest($input: LeaveRequestInput!) {
      createLeaveRequest(input: $input) { message data { uniqueId } }
    }`,
    { input }
  )
  return data.createLeaveRequest
}

export const updateLeaveRequest = (
  uniqueId: string,
  input: Omit<LeaveRequestInput, "employeeUniqueId">
) =>
  run(
    `mutation UpdateLeaveRequest($input: UpdateLeaveRequestInput!) {
      updateLeaveRequest(input: $input) { message }
    }`,
    "updateLeaveRequest",
    { input: { uniqueId, ...input } }
  )

export type LeaveStep = "approve" | "reject" | "cancel"

export const runLeaveStep = (
  step: LeaveStep,
  uniqueId: string,
  note: string | null
) => {
  const name = `${step}LeaveRequest`
  const noteType = step === "reject" ? "String!" : "String"
  return run(
    `mutation Leave($uniqueId: String!, $note: ${noteType}) {
      ${name}(uniqueId: $uniqueId, note: $note) { message }
    }`,
    name,
    { uniqueId, note }
  )
}

export const verifyLeaveDocument = (uniqueId: string) =>
  run(
    `mutation VerifyLeaveDocument($uniqueId: String!) {
      verifyLeaveDocument(uniqueId: $uniqueId) { message }
    }`,
    "verifyLeaveDocument",
    { uniqueId }
  )

export const removeLeaveDocument = (uniqueId: string) =>
  run(
    `mutation RemoveLeaveDocument($uniqueId: String!) {
      removeLeaveDocument(uniqueId: $uniqueId) { message }
    }`,
    "removeLeaveDocument",
    { uniqueId }
  )

/** Attaches the supporting document over REST, with upload progress. */
export async function uploadLeaveDocument(
  uniqueId: string,
  file: File,
  options: { onProgress?: (percent: number) => void; signal?: AbortSignal } = {}
): Promise<string> {
  const form = new FormData()
  form.append("file", file)
  const { data } = await api.post<{ message: string }>(
    `/leave-requests/${encodeURIComponent(uniqueId)}/document`,
    form,
    {
      signal: options.signal,
      onUploadProgress: (event) => {
        if (event.total) {
          options.onProgress?.(Math.round((event.loaded / event.total) * 100))
        }
      },
    }
  )
  return data.message
}

/** Opens the document in a new tab (or saves it), carrying the token. */
export async function openLeaveDocument(uniqueId: string, doc: LeaveDocument) {
  const { data } = await api.get<Blob>(
    `/leave-requests/${encodeURIComponent(uniqueId)}/document`,
    { responseType: "blob" }
  )
  const url = URL.createObjectURL(data)
  const link = document.createElement("a")
  link.href = url
  if (doc.mimeType === "application/pdf" || doc.mimeType.startsWith("image/")) {
    link.target = "_blank"
    link.rel = "noopener"
  } else {
    link.download = doc.filename
  }
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

// ---------------------------------------------------------------------------
// Balances and adjustments

export type LeaveBalance = {
  leaveType: LeaveTypeRef
  statutory: boolean
  legalConfirmed: boolean
  tracked: boolean
  cycleStart: string | null
  cycleEnd: string | null
  entitlement: string | null
  carried: string
  accrued: string
  adjusted: string
  taken: string
  pending: string
  balance: string
  available: string
  forfeited: string
  eligibleFrom: string | null
  dayBasis: DayBasis
}

const BALANCE_FIELDS = `leaveType { uniqueId code name category } statutory
  legalConfirmed tracked cycleStart cycleEnd entitlement carried accrued adjusted
  taken pending balance available forfeited eligibleFrom dayBasis`

export async function fetchLeaveBalances(
  employeeUniqueId: string,
  asOf?: string
): Promise<LeaveBalance[]> {
  const data = await gql<{ getLeaveBalances: LeaveBalance[] }>(
    `query GetLeaveBalances($employeeUniqueId: String!, $asOf: Date) {
      getLeaveBalances(employeeUniqueId: $employeeUniqueId, asOf: $asOf) {
        ${BALANCE_FIELDS}
      }
    }`,
    { employeeUniqueId, asOf }
  )
  return data.getLeaveBalances
}

export type LeaveBalanceRow = {
  employee: EmployeeRef
  unitName: string | null
  balance: LeaveBalance
}

export async function fetchLeaveBalanceReport(
  leaveTypeUniqueId: string,
  options: { asOf?: string; search?: string } & PaginationInput
): Promise<Paginated<LeaveBalanceRow>> {
  const { asOf, search, ...pagination } = options
  const data = await gql<{ getLeaveBalanceReport: Paginated<LeaveBalanceRow> }>(
    `query GetLeaveBalanceReport($leaveTypeUniqueId: String!, $asOf: Date,
        $search: String, $pagination: PaginationInput) {
      getLeaveBalanceReport(leaveTypeUniqueId: $leaveTypeUniqueId, asOf: $asOf,
          search: $search, pagination: $pagination) {
        data { employee { uniqueId employeeNumber fullName } unitName
          balance { ${BALANCE_FIELDS} } }
        ${PAGE_FIELDS}
      }
    }`,
    { leaveTypeUniqueId, asOf, search, pagination }
  )
  return data.getLeaveBalanceReport
}

export type LeaveAdjustment = {
  uniqueId: string
  leaveType: LeaveTypeRef
  kind: AdjustmentKind
  effectiveOn: string
  days: string
  reason: string
  createdBy: string | null
  createdAt: string
}

export async function fetchLeaveAdjustments(
  employeeUniqueId: string
): Promise<LeaveAdjustment[]> {
  const data = await gql<{ getLeaveAdjustments: LeaveAdjustment[] }>(
    `query GetLeaveAdjustments($employeeUniqueId: String!) {
      getLeaveAdjustments(employeeUniqueId: $employeeUniqueId) {
        uniqueId leaveType { uniqueId code name category } kind effectiveOn days
        reason createdBy createdAt
      }
    }`,
    { employeeUniqueId }
  )
  return data.getLeaveAdjustments
}

export const createLeaveAdjustment = (input: {
  employeeUniqueId: string
  leaveTypeUniqueId: string
  kind: AdjustmentKind
  effectiveOn: string
  days: string
  reason: string
}) =>
  run(
    `mutation CreateLeaveAdjustment($input: LeaveAdjustmentInput!) {
      createLeaveAdjustment(input: $input) { message }
    }`,
    "createLeaveAdjustment",
    { input }
  )

export const deleteLeaveAdjustment = (uniqueId: string) =>
  run(
    `mutation DeleteLeaveAdjustment($uniqueId: String!) {
      deleteLeaveAdjustment(uniqueId: $uniqueId) { message }
    }`,
    "deleteLeaveAdjustment",
    { uniqueId }
  )

// Leave fares: one way between two districts; the return fare is paid.

export type LeaveFare = {
  uniqueId: string
  fromDistrictUniqueId: string
  /** "Ilala (Dar es Salaam)" */
  fromDistrict: string
  toDistrictUniqueId: string
  toDistrict: string
  amount: string
  source: string | null
  updatedAt: string
}

export type LeaveFareInput = {
  fromDistrictUniqueId: string
  toDistrictUniqueId: string
  amount: string
  source: string | null
}

export async function fetchLeaveFares(): Promise<LeaveFare[]> {
  const data = await gql<{ getLeaveFares: LeaveFare[] }>(
    `query { getLeaveFares { uniqueId fromDistrictUniqueId fromDistrict
      toDistrictUniqueId toDistrict amount source updatedAt } }`
  )
  return data.getLeaveFares
}

export const createLeaveFare = (input: LeaveFareInput) =>
  run(
    `mutation($input: LeaveFareInput!) { createLeaveFare(input: $input) { message } }`,
    "createLeaveFare",
    { input }
  )

export const updateLeaveFare = (uniqueId: string, input: LeaveFareInput) =>
  run(
    `mutation($id: String!, $input: LeaveFareInput!) {
      updateLeaveFare(uniqueId: $id, input: $input) { message }
    }`,
    "updateLeaveFare",
    { id: uniqueId, input }
  )

export const deleteLeaveFare = (uniqueId: string) =>
  run(
    `mutation($id: String!) { deleteLeaveFare(uniqueId: $id) { message } }`,
    "deleteLeaveFare",
    { id: uniqueId }
  )
