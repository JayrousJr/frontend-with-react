import { gql } from "./api"
import type { Employee, EmployeeRef } from "./employees"
import type {
  LeaveBalance,
  LeavePreview,
  LeaveRequest,
  LeaveRequestInput,
} from "./leave"
import type { Paginated } from "./organisation"
import type { ChangeRequest } from "./records"
import type { RosterShift } from "./shifts"

/**
 * Employee self-service (PRD §16.1): the signed-in employee's own record.
 * Mirrors backend/src/me. No permission is needed; the server limits every
 * call to the employee linked to the account.
 */

type PaginationInput = { page?: number; limit?: number }

const PAGE_FIELDS = `total page limit totalPages hasNextPage hasPrevPage`

// ---------------------------------------------------------------------------
// Profile

export type MyLetter = {
  kind: "CERTIFICATE_OF_SERVICE"
  recordUniqueId: string
  issuedOn: string
}

export type MyProfile = {
  employee: Employee
  changeRequests: ChangeRequest[]
  letters: MyLetter[]
}

export async function fetchMyProfile(): Promise<MyProfile> {
  const data = await gql<{ getMyProfile: MyProfile }>(
    `query GetMyProfile {
      getMyProfile {
        employee {
          uniqueId employeeNumber firstName middleName lastName preferredName fullName
          status employmentType hireDate endDate phone workEmail
          workStatus
          position { uniqueId code name } orgUnit { uniqueId code name }
          dateOfBirth gender maritalStatus nationality nidaNumber passportNumber tin
          pensionScheme pensionNumber heslbIndexNumber identifiersMasked personalEmail
          residentialAddress postalAddress
          homeWard { uniqueId name council district districtUniqueId region regionUniqueId }
          bankName bankBranch bankAccountName
          bankAccountNumber heslbBeneficiary employmentUniqueId probationEndDate
          confirmationDate workLocation { uniqueId code name } retirementDate
          employer { uniqueId code name }
          manager { uniqueId employeeNumber fullName }
        }
        changeRequests {
          uniqueId employee { uniqueId employeeNumber fullName } status
          changes { field current requested } requestedBy requestedAt decidedBy
          decidedAt decisionNote canDecide canCancel
        }
        letters { kind recordUniqueId issuedOn }
      }
    }`
  )
  return data.getMyProfile
}

/** The details an employee can ask HR to change. */
export const MY_CHANGE_FIELDS = [
  "phone",
  "personalEmail",
  "residentialAddress",
  "postalAddress",
  "firstName",
  "middleName",
  "lastName",
  "dateOfBirth",
  "nationality",
  "nidaNumber",
  "passportNumber",
  "tin",
  "pensionScheme",
  "pensionNumber",
  "heslbIndexNumber",
  "bankName",
  "bankBranch",
  "bankAccountName",
  "bankAccountNumber",
] as const

export type MyChangeField = (typeof MY_CHANGE_FIELDS)[number]
export type MyProfileChangeInput = Partial<Record<MyChangeField, string>>

export async function requestMyProfileChange(
  input: MyProfileChangeInput
): Promise<string> {
  const data = await gql<{ requestMyProfileChange: { message: string } }>(
    `mutation RequestMyProfileChange($input: MyProfileChangeInput!) {
      requestMyProfileChange(input: $input) { message }
    }`,
    { input }
  )
  return data.requestMyProfileChange.message
}

export async function cancelMyProfileChange(uniqueId: string): Promise<string> {
  const data = await gql<{ cancelMyProfileChange: { message: string } }>(
    `mutation CancelMyProfileChange($uniqueId: String!) {
      cancelMyProfileChange(uniqueId: $uniqueId) { message }
    }`,
    { uniqueId }
  )
  return data.cancelMyProfileChange.message
}

// ---------------------------------------------------------------------------
// Leave

const REQUEST_FIELDS = `uniqueId number employee { uniqueId employeeNumber fullName }
  unitName positionTitle leaveType { uniqueId code name category }
  startDate endDate startHalf endHalf days reason status payPercent reducedFrom
  reducedPercent document { filename mimeType size verifiedBy verifiedAt }
  documentRequired preparedBy createdAt decidedBy decidedAt decisionNote
  canEdit canDecide canCancel`

export async function fetchMyLeaveBalances(): Promise<LeaveBalance[]> {
  const data = await gql<{ getMyLeaveBalances: LeaveBalance[] }>(
    `query GetMyLeaveBalances {
      getMyLeaveBalances {
        leaveType { uniqueId code name category } statutory legalConfirmed tracked
        cycleStart cycleEnd entitlement carried accrued adjusted taken pending
        balance available forfeited eligibleFrom dayBasis
      }
    }`
  )
  return data.getMyLeaveBalances
}

export async function fetchMyLeaveRequests(
  pagination: PaginationInput
): Promise<Paginated<LeaveRequest>> {
  const data = await gql<{ getMyLeaveRequests: Paginated<LeaveRequest> }>(
    `query GetMyLeaveRequests($pagination: PaginationInput) {
      getMyLeaveRequests(pagination: $pagination) {
        data { ${REQUEST_FIELDS} } ${PAGE_FIELDS}
      }
    }`,
    { pagination }
  )
  return data.getMyLeaveRequests
}

export type MyLeaveRequestInput = Omit<LeaveRequestInput, "employeeUniqueId">

export async function previewMyLeave(
  input: MyLeaveRequestInput
): Promise<LeavePreview> {
  const data = await gql<{ previewMyLeaveRequest: LeavePreview }>(
    `query PreviewMyLeaveRequest($input: MyLeaveRequestInput!) {
      previewMyLeaveRequest(input: $input) {
        days dayBasis tracked available after overLimit documentRequired
        payPercent legalConfirmed
      }
    }`,
    { input }
  )
  return data.previewMyLeaveRequest
}

export async function requestMyLeave(
  input: MyLeaveRequestInput
): Promise<{ message: string; data: { uniqueId: string } }> {
  const data = await gql<{
    requestMyLeave: { message: string; data: { uniqueId: string } }
  }>(
    `mutation RequestMyLeave($input: MyLeaveRequestInput!) {
      requestMyLeave(input: $input) { message data { uniqueId } }
    }`,
    { input }
  )
  return data.requestMyLeave
}

export async function cancelMyLeave(uniqueId: string): Promise<string> {
  const data = await gql<{ cancelMyLeaveRequest: { message: string } }>(
    `mutation CancelMyLeaveRequest($uniqueId: String!) {
      cancelMyLeaveRequest(uniqueId: $uniqueId) { message }
    }`,
    { uniqueId }
  )
  return data.cancelMyLeaveRequest.message
}

// ---------------------------------------------------------------------------
// Pay and roster

export type MyPayslip = {
  uniqueId: string
  /** YYYY-MM */
  period: string
  runNumber: string
  runStatus: "POSTED" | "PAID"
  paidOn: string | null
  currency: string
  gross: string
  totalDeductions: string
  net: string
}

export async function fetchMyPayslips(
  pagination: PaginationInput
): Promise<Paginated<MyPayslip>> {
  const data = await gql<{ getMyPayslips: Paginated<MyPayslip> }>(
    `query GetMyPayslips($pagination: PaginationInput) {
      getMyPayslips(pagination: $pagination) {
        data {
          uniqueId period runNumber runStatus paidOn currency gross
          totalDeductions net
        }
        ${PAGE_FIELDS}
      }
    }`,
    { pagination }
  )
  return data.getMyPayslips
}

export async function fetchMyShifts(
  from: string,
  to: string
): Promise<RosterShift[]> {
  const data = await gql<{ getMyShifts: RosterShift[] }>(
    `query GetMyShifts($from: Date!, $to: Date!) {
      getMyShifts(from: $from, to: $to) {
        uniqueId employee { uniqueId employeeNumber fullName } date
        shiftType { uniqueId name abbreviation colour kind } startTime endTime
        overnight paidMinutes nightMinutes rosterUniqueId orgUnitName rosterStatus
      }
    }`,
    { from, to }
  )
  return data.getMyShifts
}

// ---------------------------------------------------------------------------
// Logins for staff

export type SkippedLogin = { employee: EmployeeRef; reason: string }

export async function createEmployeeLogins(
  employeeUniqueIds: string[]
): Promise<{ message: string; created: number; skipped: SkippedLogin[] }> {
  const data = await gql<{
    createEmployeeLogins: {
      message: string
      created: number
      skipped: SkippedLogin[]
    }
  }>(
    `mutation CreateEmployeeLogins($input: CreateEmployeeLoginsInput!) {
      createEmployeeLogins(input: $input) {
        message created skipped { employee { uniqueId employeeNumber fullName } reason }
      }
    }`,
    { input: { employeeUniqueIds } }
  )
  return data.createEmployeeLogins
}
