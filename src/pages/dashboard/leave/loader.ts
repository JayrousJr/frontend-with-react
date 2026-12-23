import type { LoaderFunctionArgs } from "react-router"

import { todayIso } from "@/lib/format"
import {
  LEAVE_STATUSES,
  fetchLeaveBalanceReport,
  fetchLeaveRequest,
  fetchLeaveRequests,
  fetchLeaveFares,
  fetchLeaveTypes,
  type LeaveBalanceRow,
  type LeaveFare,
  type LeaveFilter,
  type LeaveRequest,
  type LeaveStatus,
  type LeaveType,
} from "@/services/leave"
import type { Paginated } from "@/services/organisation"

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

/** Every request, those waiting for my decision, or those still pending. */
export const LEAVE_VIEWS = ["all", "awaiting", "pending"] as const
export type LeaveView = (typeof LEAVE_VIEWS)[number]

export type LeaveRequestsData = {
  view: LeaveView
  requests: Paginated<LeaveRequest>
  types: LeaveType[]
}

export async function leaveRequestsLoader({
  request,
}: LoaderFunctionArgs): Promise<LeaveRequestsData> {
  const params = new URL(request.url).searchParams
  const view = oneOf(LEAVE_VIEWS, params.get("view")) ?? "all"
  const filter: LeaveFilter = {
    search: params.get("q") || undefined,
    status: oneOf<LeaveStatus>(LEAVE_STATUSES, params.get("status")),
    leaveTypeUniqueId: params.get("type") || undefined,
    from: params.get("from") || undefined,
    to: params.get("to") || undefined,
  }
  if (view === "awaiting") filter.awaitingMe = true
  if (view === "pending") filter.status = "PENDING"
  const [requests, types] = await Promise.all([
    fetchLeaveRequests(filter, paging(params)),
    fetchLeaveTypes(),
  ])
  return { view, requests, types }
}

export async function leaveRequestLoader({
  params,
}: LoaderFunctionArgs): Promise<LeaveRequest> {
  return fetchLeaveRequest(params.uniqueId!)
}

export type LeaveCalendarData = {
  month: string
  requests: LeaveRequest[]
  types: LeaveType[]
}

function monthBounds(month: string): [string, string] {
  const [y, m] = month.split("-").map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return [`${month}-01`, `${month}-${String(last).padStart(2, "0")}`]
}

/** Pending and approved leave touching one month. */
export async function leaveCalendarLoader({
  request,
}: LoaderFunctionArgs): Promise<LeaveCalendarData> {
  const params = new URL(request.url).searchParams
  const raw = params.get("month")
  const month = raw && /^\d{4}-\d{2}$/.test(raw) ? raw : todayIso().slice(0, 7)
  const [from, to] = monthBounds(month)
  const type = params.get("type") || undefined
  const [approved, pending, types] = await Promise.all([
    fetchLeaveRequests(
      { from, to, status: "APPROVED", leaveTypeUniqueId: type },
      { page: 1, limit: 100 }
    ),
    fetchLeaveRequests(
      { from, to, status: "PENDING", leaveTypeUniqueId: type },
      { page: 1, limit: 100 }
    ),
    fetchLeaveTypes(),
  ])
  return { month, requests: [...approved.data, ...pending.data], types }
}

export type LeaveBalancesData = {
  types: LeaveType[]
  typeUniqueId: string | null
  asOf: string
  rows: Paginated<LeaveBalanceRow> | null
}

export async function leaveBalancesLoader({
  request,
}: LoaderFunctionArgs): Promise<LeaveBalancesData> {
  const params = new URL(request.url).searchParams
  const types = await fetchLeaveTypes()
  const typeUniqueId =
    params.get("type") ??
    types.find((t) => t.category === "ANNUAL")?.uniqueId ??
    types[0]?.uniqueId ??
    null
  const asOf = params.get("asOf") || todayIso()
  const rows = typeUniqueId
    ? await fetchLeaveBalanceReport(typeUniqueId, {
        asOf,
        search: params.get("q") || undefined,
        ...paging(params),
      })
    : null
  return { types, typeUniqueId, asOf, rows }
}

export async function leaveTypesLoader(): Promise<LeaveType[]> {
  return fetchLeaveTypes(true)
}

export async function leaveTypeLoader({
  params,
}: LoaderFunctionArgs): Promise<LeaveType> {
  const types = await fetchLeaveTypes(true)
  const found = types.find((t) => t.uniqueId === params.uniqueId)
  if (!found) throw new Response("Not found", { status: 404 })
  return found
}

export async function leaveFaresLoader(): Promise<LeaveFare[]> {
  return fetchLeaveFares()
}
