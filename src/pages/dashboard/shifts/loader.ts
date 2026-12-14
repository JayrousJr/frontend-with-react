import { fetchApprovals, type Approval } from "@/services/approvals"
import type { LoaderFunctionArgs } from "react-router"

import { fetchOrgUnits, type Paginated } from "@/services/organisation"
import {
  ROSTER_STATUSES,
  SWAP_STATUSES,
  fetchRoster,
  fetchRosters,
  fetchShiftPatterns,
  fetchShiftSwaps,
  fetchShiftTypes,
  type Roster,
  type RosterDetail,
  type RosterStatus,
  type ShiftPattern,
  type ShiftSwap,
  type ShiftType,
  type SwapFilter,
  type SwapStatus,
} from "@/services/shifts"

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

export type RostersData = {
  rosters: Paginated<Roster>
  units: { value: string; label: string }[]
}

export async function rostersLoader({
  request,
}: LoaderFunctionArgs): Promise<RostersData> {
  const params = new URL(request.url).searchParams
  const [rosters, units] = await Promise.all([
    fetchRosters(
      {
        search: params.get("q") || undefined,
        status: oneOf<RosterStatus>(ROSTER_STATUSES, params.get("status")),
        orgUnitUniqueId: params.get("unit") || undefined,
      },
      paging(params)
    ),
    fetchOrgUnits({ status: "OPEN" }, { page: 1, limit: 100 }),
  ])
  return {
    rosters,
    units: units.data.map((u) => ({ value: u.uniqueId, label: u.name })),
  }
}

export type RosterData = {
  roster: RosterDetail
  types: ShiftType[]
  patterns: ShiftPattern[]
}

export async function rosterLoader({
  params,
}: LoaderFunctionArgs): Promise<RosterData> {
  const [roster, types, patterns] = await Promise.all([
    fetchRoster(params.uniqueId!),
    fetchShiftTypes(),
    fetchShiftPatterns(),
  ])
  return { roster, types, patterns }
}

/** Every swap, those waiting for my decision, or those still pending. */
export const SWAP_VIEWS = ["all", "awaiting", "pending"] as const
export type SwapView = (typeof SWAP_VIEWS)[number]

export type SwapsData = {
  view: SwapView
  swaps: Paginated<ShiftSwap>
  /** Each swap's approval run, by swap */
  approvals: Record<string, Approval>
}

export async function swapsLoader({
  request,
}: LoaderFunctionArgs): Promise<SwapsData> {
  const params = new URL(request.url).searchParams
  const view = oneOf(SWAP_VIEWS, params.get("view")) ?? "all"
  const filter: SwapFilter = {
    status: oneOf<SwapStatus>(SWAP_STATUSES, params.get("status")),
  }
  if (view === "awaiting") filter.awaitingMe = true
  if (view === "pending") filter.status = "PENDING"
  const swaps = await fetchShiftSwaps(filter, paging(params))
  const approvals = await fetchApprovals(
    "SHIFT_SWAP",
    swaps.data.filter((s) => s.status === "PENDING").map((s) => s.uniqueId)
  )
  return { view, swaps, approvals }
}

export type ShiftSetupData = { types: ShiftType[]; patterns: ShiftPattern[] }

export async function shiftSetupLoader(): Promise<ShiftSetupData> {
  const [types, patterns] = await Promise.all([
    fetchShiftTypes(true),
    fetchShiftPatterns(),
  ])
  return { types, patterns }
}
