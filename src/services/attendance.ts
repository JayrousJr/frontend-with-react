import { gql } from "./api"
import type { EmployeeRef } from "./employees"
import type { Paginated } from "./organisation"

/** Attendance, corrections and overtime (PRD §8). Mirrors backend/src/attendance. */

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

export const DAY_STATUSES = [
  "PRESENT",
  "INCOMPLETE",
  "ABSENT",
  "LEAVE",
  "HOLIDAY",
  "REST",
  "UPCOMING",
] as const
export type DayStatus = (typeof DAY_STATUSES)[number]

export type AttendanceSource = "IMPORT" | "MANUAL" | "CORRECTION"

export const CORRECTION_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const
export type CorrectionStatus = (typeof CORRECTION_STATUSES)[number]

export const OVERTIME_STATUSES = [
  "PENDING",
  "APPROVED",
  "PAID",
  "REJECTED",
  "CANCELLED",
] as const
export type OvertimeStatus = (typeof OVERTIME_STATUSES)[number]

export const OVERTIME_CATEGORIES = [
  "ORDINARY",
  "NIGHT",
  "REST_DAY",
  "PUBLIC_HOLIDAY",
] as const
export type OvertimeCategory = (typeof OVERTIME_CATEGORIES)[number]

/** One day of one employee. Times are local "HH:MM". */
export type AttendanceDay = {
  date: string
  status: DayStatus
  scheduledStart: string | null
  scheduledEnd: string | null
  scheduledOvernight: boolean
  scheduledMinutes: number
  rostered: boolean
  clockIn: string | null
  clockOut: string | null
  clockOutNextDay: boolean
  source: AttendanceSource | null
  note: string | null
  workedMinutes: number
  lateMinutes: number
  earlyMinutes: number
  extraMinutes: number
  nightMinutes: number
  tooLong: boolean
  holiday: string | null
  leaveType: string | null
  correctionPending: boolean
  overtimeRequestedMinutes: number
  overtimeApprovedMinutes: number
}

export type AttendanceSummary = {
  employee: EmployeeRef
  unit: string | null
  scheduledDays: number
  presentDays: number
  absentDays: number
  incompleteDays: number
  leaveDays: number
  lateDays: number
  lateMinutes: number
  earlyDays: number
  workedMinutes: number
  extraMinutes: number
  overtimeApprovedMinutes: number
  correctionsPending: number
}

export type AttendanceFilter = {
  from: string
  to: string
  orgUnitUniqueId?: string
  search?: string
  exceptionsOnly?: boolean
}

export async function fetchAttendanceSheet(
  filter: AttendanceFilter,
  pagination: PaginationInput
): Promise<Paginated<AttendanceSummary>> {
  const data = await gql<{ getAttendanceSheet: Paginated<AttendanceSummary> }>(
    `query AttendanceSheet($filter: AttendanceFilterInput!, $pagination: PaginationInput) {
      getAttendanceSheet(filter: $filter, pagination: $pagination) {
        data {
          employee { uniqueId employeeNumber fullName }
          unit scheduledDays presentDays absentDays incompleteDays leaveDays lateDays
          lateMinutes earlyDays workedMinutes extraMinutes overtimeApprovedMinutes
          correctionsPending
        }
        total page limit totalPages hasNextPage hasPrevPage
      }
    }`,
    { filter, pagination }
  )
  return data.getAttendanceSheet
}

export async function fetchEmployeeAttendance(
  employeeUniqueId: string,
  from: string,
  to: string
): Promise<AttendanceDay[]> {
  const data = await gql<{ getEmployeeAttendance: AttendanceDay[] }>(
    `query EmployeeAttendance($employeeUniqueId: String!, $from: Date!, $to: Date!) {
      getEmployeeAttendance(employeeUniqueId: $employeeUniqueId, from: $from, to: $to) {
        date status scheduledStart scheduledEnd scheduledOvernight scheduledMinutes rostered
        clockIn clockOut clockOutNextDay source note workedMinutes lateMinutes earlyMinutes
        extraMinutes nightMinutes tooLong holiday leaveType correctionPending
        overtimeRequestedMinutes overtimeApprovedMinutes
      }
    }`,
    { employeeUniqueId, from, to }
  )
  return data.getEmployeeAttendance
}

export const recordAttendance = (input: {
  employeeUniqueId: string
  date: string
  clockIn?: string | null
  clockOut?: string | null
  note: string
}) =>
  run(
    `mutation RecordAttendance($input: RecordAttendanceInput!) {
      recordAttendance(input: $input) { message }
    }`,
    "recordAttendance",
    { input }
  )

// ---------------------------------------------------------------------------
// Corrections

export type AttendanceCorrection = {
  uniqueId: string
  employee: EmployeeRef
  workDate: string
  originalIn: string | null
  originalOut: string | null
  originalOutNextDay: boolean
  originalSource: AttendanceSource | null
  requestedIn: string | null
  requestedOut: string | null
  requestedOutNextDay: boolean
  reason: string
  status: CorrectionStatus
  requestedBy: string | null
  createdAt: string
  decidedBy: string | null
  decidedAt: string | null
  decisionNote: string | null
  canDecide: boolean
  canCancel: boolean
}

export type CorrectionFilter = {
  status?: CorrectionStatus
  employeeUniqueId?: string
  awaitingMe?: boolean
}

export async function fetchCorrections(
  filter: CorrectionFilter,
  pagination: PaginationInput
): Promise<Paginated<AttendanceCorrection>> {
  const data = await gql<{
    getAttendanceCorrections: Paginated<AttendanceCorrection>
  }>(
    `query AttendanceCorrections($filter: AttendanceCorrectionFilterInput, $pagination: PaginationInput) {
      getAttendanceCorrections(filter: $filter, pagination: $pagination) {
        data {
          uniqueId employee { uniqueId employeeNumber fullName } workDate
          originalIn originalOut originalOutNextDay originalSource
          requestedIn requestedOut requestedOutNextDay reason status requestedBy createdAt
          decidedBy decidedAt decisionNote canDecide canCancel
        }
        total page limit totalPages hasNextPage hasPrevPage
      }
    }`,
    { filter, pagination }
  )
  return data.getAttendanceCorrections
}

export const requestCorrection = (input: {
  employeeUniqueId: string
  date: string
  clockIn?: string | null
  clockOut?: string | null
  reason: string
}) =>
  run(
    `mutation RequestAttendanceCorrection($input: RequestAttendanceCorrectionInput!) {
      requestAttendanceCorrection(input: $input) { message }
    }`,
    "requestAttendanceCorrection",
    { input }
  )

export const approveCorrection = (uniqueId: string, note?: string) =>
  run(
    `mutation ApproveAttendanceCorrection($uniqueId: String!, $note: String) {
      approveAttendanceCorrection(uniqueId: $uniqueId, note: $note) { message }
    }`,
    "approveAttendanceCorrection",
    { uniqueId, note: note || null }
  )

export const rejectCorrection = (uniqueId: string, note: string) =>
  run(
    `mutation RejectAttendanceCorrection($uniqueId: String!, $note: String!) {
      rejectAttendanceCorrection(uniqueId: $uniqueId, note: $note) { message }
    }`,
    "rejectAttendanceCorrection",
    { uniqueId, note }
  )

export const cancelCorrection = (uniqueId: string) =>
  run(
    `mutation CancelAttendanceCorrection($uniqueId: String!) {
      cancelAttendanceCorrection(uniqueId: $uniqueId) { message }
    }`,
    "cancelAttendanceCorrection",
    { uniqueId }
  )

// ---------------------------------------------------------------------------
// Overtime

export type OvertimeRequest = {
  uniqueId: string
  employee: EmployeeRef
  workDate: string
  category: OvertimeCategory
  scheduledMinutes: number
  actualMinutes: number | null
  extraMinutes: number | null
  requestedMinutes: number
  approvedMinutes: number | null
  ratePercent: number
  reason: string
  payPeriod: string
  status: OvertimeStatus
  requestedBy: string | null
  createdAt: string
  decidedBy: string | null
  decidedAt: string | null
  decisionNote: string | null
  payRunNumber: string | null
  cycleMinutes: number
  cycleLimitMinutes: number
  canDecide: boolean
  canCancel: boolean
}

export type OvertimeFilter = {
  status?: OvertimeStatus
  employeeUniqueId?: string
  payPeriod?: string
  awaitingMe?: boolean
}

export async function fetchOvertime(
  filter: OvertimeFilter,
  pagination: PaginationInput
): Promise<Paginated<OvertimeRequest>> {
  const data = await gql<{ getOvertimeRequests: Paginated<OvertimeRequest> }>(
    `query OvertimeRequests($filter: OvertimeFilterInput, $pagination: PaginationInput) {
      getOvertimeRequests(filter: $filter, pagination: $pagination) {
        data {
          uniqueId employee { uniqueId employeeNumber fullName } workDate category
          scheduledMinutes actualMinutes extraMinutes requestedMinutes approvedMinutes
          ratePercent reason payPeriod status requestedBy createdAt decidedBy decidedAt
          decisionNote payRunNumber cycleMinutes cycleLimitMinutes canDecide canCancel
        }
        total page limit totalPages hasNextPage hasPrevPage
      }
    }`,
    { filter, pagination }
  )
  return data.getOvertimeRequests
}

export const requestOvertime = (input: {
  employeeUniqueId: string
  date: string
  minutes: number
  category?: OvertimeCategory | null
  reason: string
  payPeriod?: string | null
}) =>
  run(
    `mutation RequestOvertime($input: RequestOvertimeInput!) {
      requestOvertime(input: $input) { message }
    }`,
    "requestOvertime",
    { input }
  )

export const approveOvertime = (
  uniqueId: string,
  input: { approvedMinutes?: number; payPeriod?: string; note?: string }
) =>
  run(
    `mutation ApproveOvertime($uniqueId: String!, $approvedMinutes: Int, $payPeriod: String, $note: String) {
      approveOvertime(uniqueId: $uniqueId, approvedMinutes: $approvedMinutes, payPeriod: $payPeriod, note: $note) { message }
    }`,
    "approveOvertime",
    {
      uniqueId,
      approvedMinutes: input.approvedMinutes ?? null,
      payPeriod: input.payPeriod || null,
      note: input.note || null,
    }
  )

export const rejectOvertime = (uniqueId: string, note: string) =>
  run(
    `mutation RejectOvertime($uniqueId: String!, $note: String!) {
      rejectOvertime(uniqueId: $uniqueId, note: $note) { message }
    }`,
    "rejectOvertime",
    { uniqueId, note }
  )

export const cancelOvertime = (uniqueId: string, note?: string) =>
  run(
    `mutation CancelOvertime($uniqueId: String!, $note: String) {
      cancelOvertime(uniqueId: $uniqueId, note: $note) { message }
    }`,
    "cancelOvertime",
    { uniqueId, note: note || null }
  )

/** 90 → "1:30". */
export function hours(minutes: number): string {
  const sign = minutes < 0 ? "−" : ""
  const m = Math.abs(Math.round(minutes))
  return `${sign}${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`
}
