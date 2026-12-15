import type { LoaderFunctionArgs } from "react-router"

import { fetchApprovals, type Approval } from "@/services/approvals"
import type { LeaveBalance, LeaveRequest } from "@/services/leave"
import {
  fetchMyLeaveBalances,
  fetchMyLeaveRequests,
  fetchMyPayslips,
  fetchMyProfile,
  fetchMyShifts,
  type MyPayslip,
  type MyProfile,
} from "@/services/me"
import type { Paginated } from "@/services/organisation"
import type { RosterShift } from "@/services/shifts"
import { monthRange, thisMonth } from "../attendance/utils"

function paging(params: URLSearchParams) {
  return {
    page: Number(params.get("page") ?? "1") || 1,
    limit: Number(params.get("limit") ?? "20") || 20,
  }
}

export type MyProfileData = { profile: MyProfile }

export async function myProfileLoader(): Promise<MyProfileData> {
  return { profile: await fetchMyProfile() }
}

export type MyLeaveData = {
  balances: LeaveBalance[]
  requests: Paginated<LeaveRequest>
  approvals: Record<string, Approval>
}

export async function myLeaveLoader({
  request,
}: LoaderFunctionArgs): Promise<MyLeaveData> {
  const params = new URL(request.url).searchParams
  const [balances, requests] = await Promise.all([
    fetchMyLeaveBalances(),
    fetchMyLeaveRequests(paging(params)),
  ])
  const pending = requests.data
    .filter((r) => r.status === "PENDING")
    .map((r) => r.uniqueId)
  const approvals = await fetchApprovals("LEAVE_REQUEST", pending)
  return { balances, requests, approvals }
}

export type MyPayslipsData = { payslips: Paginated<MyPayslip> }

export async function myPayslipsLoader({
  request,
}: LoaderFunctionArgs): Promise<MyPayslipsData> {
  const params = new URL(request.url).searchParams
  return { payslips: await fetchMyPayslips(paging(params)) }
}

export type MyRequestsData = {
  leave: LeaveRequest[]
  profile: MyProfile
  approvals: Record<string, Approval>
}

/** Everything the employee has asked for that goes through approval. */
export async function myRequestsLoader(): Promise<MyRequestsData> {
  const [leave, profile] = await Promise.all([
    fetchMyLeaveRequests({ page: 1, limit: 50 }),
    fetchMyProfile(),
  ])
  const [leaveApprovals, changeApprovals] = await Promise.all([
    fetchApprovals(
      "LEAVE_REQUEST",
      leave.data.filter((r) => r.status === "PENDING").map((r) => r.uniqueId)
    ),
    fetchApprovals(
      "EMPLOYEE_CHANGE",
      profile.changeRequests
        .filter((r) => r.status === "PENDING")
        .map((r) => r.uniqueId)
    ),
  ])
  return {
    leave: leave.data,
    profile,
    approvals: { ...leaveApprovals, ...changeApprovals },
  }
}

export type MyRosterData = { month: string; shifts: RosterShift[] }

export async function myRosterLoader({
  request,
}: LoaderFunctionArgs): Promise<MyRosterData> {
  const raw = new URL(request.url).searchParams.get("month")
  const month = raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : thisMonth()
  const [from, to] = monthRange(month)
  return { month, shifts: await fetchMyShifts(from, to) }
}
