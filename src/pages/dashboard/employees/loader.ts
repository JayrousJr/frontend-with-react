import { fetchApprovals, type Approval } from "@/services/approvals"
import {
  fetchContracts,
  fetchEmployeeContracts,
  type ContractFlags,
  type ContractSummary,
} from "@/services/contracts"
import { fetchSalaryHistory, type SalaryHistoryEntry } from "@/services/salary"
import { fetchEmployeeExits, type ExitSummary } from "@/services/exits"
import type { LoaderFunctionArgs } from "react-router"
import { fetchEmployeePayItems, type PayItem } from "@/services/payroll"
import { fetchEmployeePayslips, type EmployeePayslip } from "@/services/payruns"
import { fetchAuditLogs, type AuditLog } from "@/services/organisation"
import {
  EMPLOYEE_SORTS,
  EMPLOYEE_STATUSES,
  EMPLOYMENT_TYPES,
  fetchEmployee,
  fetchEmployeeOptions,
  fetchEmployees,
  type EmployeeOptions,
  type EmployeeRecord,
  type EmployeeSort,
  type EmployeeStatus,
  type EmployeeSummary,
  type EmploymentType,
} from "@/services/employees"
import type { Paginated } from "@/services/organisation"
import {
  fetchChangeRequests,
  fetchDocumentTypes,
  fetchDueLists,
  fetchEmployeeRecords,
  type ChangeRequest,
  type ChangeRequestStatus,
  type DocumentType,
  type DueLists,
  type EmployeeRecords,
} from "@/services/records"

function oneOf<T extends string>(
  values: readonly T[],
  raw: string | null
): T | undefined {
  return values.includes(raw as T) ? (raw as T) : undefined
}

export type EmployeesData = {
  employees: Paginated<EmployeeSummary>
  options: EmployeeOptions
}

/**
 * The list comes from the URL: q, status (ACTIVE unless "ALL" or another
 * status is given), type, unit, sort, page and limit.
 */
export async function employeesLoader({
  request,
}: LoaderFunctionArgs): Promise<EmployeesData> {
  const params = new URL(request.url).searchParams
  const statusParam = params.get("status")
  const status: EmployeeStatus | undefined =
    statusParam === "ALL"
      ? undefined
      : (oneOf(EMPLOYEE_STATUSES, statusParam) ?? "ACTIVE")
  const [employees, options] = await Promise.all([
    fetchEmployees(
      {
        search: params.get("q") || undefined,
        status,
        employmentType: oneOf<EmploymentType>(
          EMPLOYMENT_TYPES,
          params.get("type")
        ),
        orgUnitUniqueId: params.get("unit") || undefined,
        includeSubunits: true,
      },
      {
        page: Number(params.get("page") ?? "1") || 1,
        limit: Number(params.get("limit") ?? "20") || 20,
      },
      oneOf<EmployeeSort>(EMPLOYEE_SORTS, params.get("sort")) ?? "NAME"
    ),
    fetchEmployeeOptions(),
  ])
  return { employees, options }
}

export type EmployeeData = EmployeeRecord & {
  options: EmployeeOptions
  /** Null when the user may not read the audit log */
  history: AuditLog[] | null
  records: EmployeeRecords
  documentTypes: DocumentType[]
  /** Null when the user may not read contracts */
  contracts: (ContractSummary & ContractFlags)[] | null
  /** Null when the user may not read exits */
  exits: ExitSummary[] | null
  /** Null when the user may not read payroll */
  payItems: PayItem[] | null
  /** Payslips from posted runs; null when the user may not read payroll */
  payslips: EmployeePayslip[] | null
  /** Null when the user may read neither contracts nor payroll */
  salaryHistory: SalaryHistoryEntry[] | null
}

export async function employeeLoader({
  params,
}: LoaderFunctionArgs): Promise<EmployeeData> {
  const id = params.uniqueId!
  const [
    record,
    options,
    history,
    records,
    documentTypes,
    contracts,
    exits,
    payItems,
    payslips,
    salaryHistory,
  ] = await Promise.all([
    fetchEmployee(id),
    fetchEmployeeOptions(),
    fetchAuditLogs("Employee", id).catch(() => null),
    fetchEmployeeRecords(id),
    fetchDocumentTypes(),
    fetchEmployeeContracts(id).catch(() => null),
    fetchEmployeeExits(id).catch(() => null),
    fetchEmployeePayItems(id, true).catch(() => null),
    fetchEmployeePayslips(id).catch(() => null),
    fetchSalaryHistory(id).catch(() => null),
  ])
  return {
    ...record,
    options,
    history,
    records,
    documentTypes,
    contracts,
    exits,
    payItems,
    payslips,
    salaryHistory,
  }
}

export type EmployeeFormData = {
  options: EmployeeOptions
  /** Set when editing */
  record: EmployeeRecord | null
}

export async function employeeFormLoader({
  params,
}: LoaderFunctionArgs): Promise<EmployeeFormData> {
  const [options, record] = await Promise.all([
    fetchEmployeeOptions(),
    params.uniqueId ? fetchEmployee(params.uniqueId) : null,
  ])
  return { options, record }
}

export type ApprovalsData = {
  status: ChangeRequestStatus
  requests: Paginated<ChangeRequest>
  /** Each request's approval run, by request */
  approvals: Record<string, Approval>
}

const CHANGE_STATUSES: readonly ChangeRequestStatus[] = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]

/** status (PENDING by default), page and limit come from the URL. */
export async function approvalsLoader({
  request,
}: LoaderFunctionArgs): Promise<ApprovalsData> {
  const params = new URL(request.url).searchParams
  const status = oneOf(CHANGE_STATUSES, params.get("status")) ?? "PENDING"
  const requests = await fetchChangeRequests(
    { status },
    {
      page: Number(params.get("page") ?? "1") || 1,
      limit: Number(params.get("limit") ?? "20") || 20,
    }
  )
  const approvals = await fetchApprovals(
    "EMPLOYEE_CHANGE",
    requests.data.map((r) => r.uniqueId)
  )
  return { status, requests, approvals }
}

export type DueData = DueLists & {
  /** Contracts ending within 90 days; null when the user may not read contracts */
  contracts: (ContractSummary & ContractFlags)[] | null
}

export async function dueLoader(): Promise<DueData> {
  const [due, contracts] = await Promise.all([
    fetchDueLists(),
    fetchContracts({ expiringWithinDays: 90 }, { page: 1, limit: 100 })
      .then((page) => page.data)
      .catch(() => null),
  ])
  return { ...due, contracts }
}
