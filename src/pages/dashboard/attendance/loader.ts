import type { LoaderFunctionArgs } from "react-router"

import { fetchApprovals, type Approval } from "@/services/approvals"
import {
  CORRECTION_STATUSES,
  OVERTIME_STATUSES,
  fetchAttendanceSheet,
  fetchCorrections,
  fetchEmployeeAttendance,
  fetchOvertime,
  type AttendanceCorrection,
  type AttendanceDay,
  type AttendanceSummary,
  type CorrectionFilter,
  type CorrectionStatus,
  type OvertimeFilter,
  type OvertimeRequest,
  type OvertimeStatus,
} from "@/services/attendance"
import { fetchEmployee } from "@/services/employees"
import { fetchOrgUnits, type Paginated } from "@/services/organisation"
import { monthRange, thisMonth } from "./utils"

function oneOf<T extends string>(
  values: readonly T[],
  raw: string | null
): T | undefined {
  return values.includes(raw as T) ? (raw as T) : undefined
}

function paging(params: URLSearchParams) {
  return {
    page: Number(params.get("page") ?? "1") || 1,
    limit: Number(params.get("limit") ?? "20") || 20,
  }
}

function month(params: URLSearchParams) {
  const raw = params.get("month")
  return raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : thisMonth()
}

export type AttendanceData = {
  month: string
  sheet: Paginated<AttendanceSummary>
  units: { value: string; label: string }[]
}

export async function attendanceLoader({
  request,
}: LoaderFunctionArgs): Promise<AttendanceData> {
  const params = new URL(request.url).searchParams
  const m = month(params)
  const [from, to] = monthRange(m)
  const [sheet, units] = await Promise.all([
    fetchAttendanceSheet(
      {
        from,
        to,
        orgUnitUniqueId: params.get("unit") || undefined,
        search: params.get("q") || undefined,
        exceptionsOnly: params.get("exceptions") === "1" || undefined,
      },
      paging(params)
    ),
    fetchOrgUnits({ status: "OPEN" }, { page: 1, limit: 100 }),
  ])
  return {
    month: m,
    sheet,
    units: units.data.map((u) => ({ value: u.uniqueId, label: u.name })),
  }
}

export type EmployeeAttendanceData = {
  month: string
  employee: { uniqueId: string; fullName: string; employeeNumber: string }
  days: AttendanceDay[]
}

export async function employeeAttendanceLoader({
  request,
  params,
}: LoaderFunctionArgs): Promise<EmployeeAttendanceData> {
  const search = new URL(request.url).searchParams
  const m = month(search)
  const [from, to] = monthRange(m)
  const [record, days] = await Promise.all([
    fetchEmployee(params.uniqueId!),
    fetchEmployeeAttendance(params.uniqueId!, from, to),
  ])
  return {
    month: m,
    employee: {
      uniqueId: record.employee.uniqueId,
      fullName: record.employee.fullName,
      employeeNumber: record.employee.employeeNumber,
    },
    days,
  }
}

/** Every request, those waiting for my decision, or those still pending. */
export const VIEWS = ["all", "awaiting", "pending"] as const
export type View = (typeof VIEWS)[number]

export type CorrectionsData = {
  view: View
  corrections: Paginated<AttendanceCorrection>
  approvals: Record<string, Approval>
}

export async function correctionsLoader({
  request,
}: LoaderFunctionArgs): Promise<CorrectionsData> {
  const params = new URL(request.url).searchParams
  const view = oneOf(VIEWS, params.get("view")) ?? "all"
  const filter: CorrectionFilter = {
    status: oneOf<CorrectionStatus>(CORRECTION_STATUSES, params.get("status")),
  }
  if (view === "awaiting") filter.awaitingMe = true
  if (view === "pending") filter.status = "PENDING"
  const corrections = await fetchCorrections(filter, paging(params))
  const approvals = await fetchApprovals(
    "ATTENDANCE_CORRECTION",
    corrections.data
      .filter((c) => c.status === "PENDING")
      .map((c) => c.uniqueId)
  )
  return { view, corrections, approvals }
}

export type OvertimeData = {
  view: View
  overtime: Paginated<OvertimeRequest>
  approvals: Record<string, Approval>
}

export async function overtimeLoader({
  request,
}: LoaderFunctionArgs): Promise<OvertimeData> {
  const params = new URL(request.url).searchParams
  const view = oneOf(VIEWS, params.get("view")) ?? "all"
  const filter: OvertimeFilter = {
    status: oneOf<OvertimeStatus>(OVERTIME_STATUSES, params.get("status")),
    payPeriod: params.get("period") || undefined,
  }
  if (view === "awaiting") filter.awaitingMe = true
  if (view === "pending") filter.status = "PENDING"
  const overtime = await fetchOvertime(filter, paging(params))
  const approvals = await fetchApprovals(
    "OVERTIME",
    overtime.data.filter((o) => o.status === "PENDING").map((o) => o.uniqueId)
  )
  return { view, overtime, approvals }
}
