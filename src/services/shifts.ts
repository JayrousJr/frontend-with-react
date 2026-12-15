import { gql } from "./api"
import type { EmployeeRef } from "./employees"
import type { NamedRef, Paginated } from "./organisation"
import type { Weekday } from "./settings"

/** Shift types, rotation patterns, rosters and swaps (PRD §9). Mirrors backend/src/shifts. */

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

export const SHIFT_KINDS = ["REGULAR", "ON_CALL"] as const
export type ShiftKind = (typeof SHIFT_KINDS)[number]

/** The colours a shift type can take; the backend accepts these keys. */
export const SHIFT_COLOURS = [
  "blue",
  "teal",
  "green",
  "amber",
  "orange",
  "rose",
  "violet",
  "slate",
] as const
export type ShiftColour = (typeof SHIFT_COLOURS)[number]

export const ROSTER_STATUSES = ["DRAFT", "PUBLISHED"] as const
export type RosterStatus = (typeof ROSTER_STATUSES)[number]

export const SWAP_KINDS = ["SWAP", "COVER"] as const
export type SwapKind = (typeof SWAP_KINDS)[number]

export const SWAP_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const
export type SwapStatus = (typeof SWAP_STATUSES)[number]

export type ShiftIssueCode =
  "SHORT_REST" | "NO_DAY_OFF" | "WEEKLY_HOURS" | "ON_LEAVE" | "NOT_EMPLOYED"

// ---------------------------------------------------------------------------
// Shift types and patterns

export type ShiftType = {
  uniqueId: string
  name: string
  abbreviation: string
  kind: ShiftKind
  startTime: string
  endTime: string
  overnight: boolean
  breakMinutes: number
  paidMinutes: number
  nightMinutes: number
  colour: string
  description: string | null
  isActive: boolean
}

const TYPE_FIELDS = `uniqueId name abbreviation kind startTime endTime overnight
  breakMinutes paidMinutes nightMinutes colour description isActive`

export type ShiftTypeInput = {
  name: string
  abbreviation: string
  kind: ShiftKind
  startTime: string
  endTime: string
  breakMinutes: number
  colour: string
  description?: string | null
}

export type ShiftPattern = {
  uniqueId: string
  name: string
  description: string | null
  days: { position: number; shiftType: ShiftType | null }[]
}

const PATTERN_FIELDS = `uniqueId name description
  days { position shiftType { ${TYPE_FIELDS} } }`

export type ShiftPatternInput = {
  name: string
  description?: string | null
  /** A shift type's uniqueId per day, null for a day off */
  days: (string | null)[]
}

export async function fetchShiftTypes(
  includeInactive = false
): Promise<ShiftType[]> {
  const data = await gql<{ getShiftTypes: ShiftType[] }>(
    `query ShiftTypes($all: Boolean) { getShiftTypes(includeInactive: $all) { ${TYPE_FIELDS} } }`,
    { all: includeInactive }
  )
  return data.getShiftTypes
}

export async function fetchShiftPatterns(): Promise<ShiftPattern[]> {
  const data = await gql<{ getShiftPatterns: ShiftPattern[] }>(
    `query ShiftPatterns { getShiftPatterns { ${PATTERN_FIELDS} } }`
  )
  return data.getShiftPatterns
}

export const createShiftType = (input: ShiftTypeInput) =>
  run(
    `mutation CreateShiftType($input: ShiftTypeInput!) { createShiftType(input: $input) { message } }`,
    "createShiftType",
    { input }
  )

export const updateShiftType = (
  input: Partial<ShiftTypeInput> & { uniqueId: string; isActive?: boolean }
) =>
  run(
    `mutation UpdateShiftType($input: UpdateShiftTypeInput!) { updateShiftType(input: $input) { message } }`,
    "updateShiftType",
    { input }
  )

export const deleteShiftType = (uniqueId: string) =>
  run(
    `mutation DeleteShiftType($uniqueId: String!) { deleteShiftType(uniqueId: $uniqueId) { message } }`,
    "deleteShiftType",
    { uniqueId }
  )

export const createShiftPattern = (input: ShiftPatternInput) =>
  run(
    `mutation CreateShiftPattern($input: ShiftPatternInput!) { createShiftPattern(input: $input) { message } }`,
    "createShiftPattern",
    { input }
  )

export const updateShiftPattern = (
  input: ShiftPatternInput & { uniqueId: string }
) =>
  run(
    `mutation UpdateShiftPattern($input: UpdateShiftPatternInput!) { updateShiftPattern(input: $input) { message } }`,
    "updateShiftPattern",
    { input }
  )

export const deleteShiftPattern = (uniqueId: string) =>
  run(
    `mutation DeleteShiftPattern($uniqueId: String!) { deleteShiftPattern(uniqueId: $uniqueId) { message } }`,
    "deleteShiftPattern",
    { uniqueId }
  )

// ---------------------------------------------------------------------------
// Rosters

export type ShiftTypeRef = {
  uniqueId: string
  name: string
  abbreviation: string
  colour: string
  kind: ShiftKind
}

export type RosterShift = {
  uniqueId: string
  employee: EmployeeRef
  date: string
  shiftType: ShiftTypeRef
  startTime: string
  endTime: string
  overnight: boolean
  paidMinutes: number
  nightMinutes: number
  rosterUniqueId: string
  orgUnitName: string
  rosterStatus: RosterStatus
}

const SHIFT_FIELDS = `uniqueId employee { uniqueId employeeNumber fullName } date
  shiftType { uniqueId name abbreviation colour kind } startTime endTime overnight
  paidMinutes nightMinutes rosterUniqueId orgUnitName rosterStatus`

export type RosterMember = {
  employee: EmployeeRef
  positionTitle: string | null
  hireDate: string
  endDate: string | null
  shiftCount: number
  paidMinutes: number
  nightMinutes: number
  holidayShifts: number
}

export type RosterDay = {
  date: string
  weekday: Weekday
  workingDay: boolean
  holiday: string | null
}

export type ShiftIssue = {
  employee: EmployeeRef
  date: string
  code: ShiftIssueCode
  minutes: number | null
  days: number | null
  leaveType: string | null
}

export type Roster = {
  uniqueId: string
  orgUnit: NamedRef
  /** Typed heading; null prints "<unit> Roster" */
  title: string | null
  startDate: string
  endDate: string
  status: RosterStatus
  publishedAt: string | null
  publishedBy: string | null
  note: string | null
  createdAt: string
  memberCount: number
  shiftCount: number
  pendingSwaps: number
}

export type RosterDetail = Roster & {
  members: RosterMember[]
  shifts: RosterShift[]
  days: RosterDay[]
  leave: { employeeUniqueId: string; date: string; leaveType: string }[]
  issues: ShiftIssue[]
}

const ROSTER_FIELDS = `uniqueId orgUnit { uniqueId name } title startDate endDate status
  publishedAt publishedBy note createdAt memberCount shiftCount pendingSwaps`

const DETAIL_FIELDS = `${ROSTER_FIELDS}
  members { employee { uniqueId employeeNumber fullName } positionTitle hireDate endDate
    shiftCount paidMinutes nightMinutes holidayShifts }
  shifts { ${SHIFT_FIELDS} }
  days { date weekday workingDay holiday }
  leave { employeeUniqueId date leaveType }
  issues { employee { uniqueId employeeNumber fullName } date code minutes days leaveType }`

export type RosterFilter = {
  search?: string
  orgUnitUniqueId?: string
  status?: RosterStatus
  from?: string
  to?: string
}

export async function fetchRosters(
  filter: RosterFilter,
  pagination: PaginationInput
): Promise<Paginated<Roster>> {
  const data = await gql<{ getRosters: Paginated<Roster> }>(
    `query Rosters($pagination: PaginationInput, $filter: RosterFilterInput) {
      getRosters(pagination: $pagination, filter: $filter) {
        data { ${ROSTER_FIELDS} } ${PAGE_FIELDS}
      }
    }`,
    { pagination, filter }
  )
  return data.getRosters
}

export async function fetchRoster(uniqueId: string): Promise<RosterDetail> {
  const data = await gql<{ getRoster: RosterDetail }>(
    `query Roster($uniqueId: String!) { getRoster(uniqueId: $uniqueId) { ${DETAIL_FIELDS} } }`,
    { uniqueId }
  )
  return data.getRoster
}

export async function fetchEmployeeShifts(
  employeeUniqueId: string,
  from: string,
  to: string
): Promise<RosterShift[]> {
  const data = await gql<{ getEmployeeShifts: RosterShift[] }>(
    `query EmployeeShifts($e: String!, $from: Date!, $to: Date!) {
      getEmployeeShifts(employeeUniqueId: $e, from: $from, to: $to) { ${SHIFT_FIELDS} }
    }`,
    { e: employeeUniqueId, from, to }
  )
  return data.getEmployeeShifts
}

export async function createRoster(input: {
  orgUnitUniqueId: string
  title?: string
  startDate: string
  endDate: string
  includeSubUnits: boolean
}): Promise<{ message: string; uniqueId: string }> {
  const data = await gql<{
    createRoster: { message: string; data: { uniqueId: string } }
  }>(
    `mutation CreateRoster($input: CreateRosterInput!) {
      createRoster(input: $input) { message data { uniqueId } }
    }`,
    { input }
  )
  return {
    message: data.createRoster.message,
    uniqueId: data.createRoster.data.uniqueId,
  }
}

export const renameRoster = (uniqueId: string, title: string) =>
  run(
    `mutation RenameRoster($uniqueId: String!, $title: String) {
      renameRoster(uniqueId: $uniqueId, title: $title) { message }
    }`,
    "renameRoster",
    { uniqueId, title: title.trim() || null }
  )

export const deleteRoster = (uniqueId: string) =>
  run(
    `mutation DeleteRoster($uniqueId: String!) { deleteRoster(uniqueId: $uniqueId) { message } }`,
    "deleteRoster",
    { uniqueId }
  )

export const addRosterMembers = (
  rosterUniqueId: string,
  employeeUniqueIds: string[]
) =>
  run(
    `mutation AddRosterMembers($r: String!, $e: [String!]!) {
      addRosterMembers(rosterUniqueId: $r, employeeUniqueIds: $e) { message }
    }`,
    "addRosterMembers",
    { r: rosterUniqueId, e: employeeUniqueIds }
  )

export const removeRosterMember = (
  rosterUniqueId: string,
  employeeUniqueId: string
) =>
  run(
    `mutation RemoveRosterMember($r: String!, $e: String!) {
      removeRosterMember(rosterUniqueId: $r, employeeUniqueId: $e) { message }
    }`,
    "removeRosterMember",
    { r: rosterUniqueId, e: employeeUniqueId }
  )

export type RosterCell = {
  employeeUniqueId: string
  date: string
  shiftTypeUniqueId: string | null
}

export const setRosterShifts = (rosterUniqueId: string, cells: RosterCell[]) =>
  run(
    `mutation SetRosterShifts($r: String!, $c: [RosterCellInput!]!) {
      setRosterShifts(rosterUniqueId: $r, cells: $c) { message }
    }`,
    "setRosterShifts",
    { r: rosterUniqueId, c: cells }
  )

export const applyShiftPattern = (input: {
  rosterUniqueId: string
  patternUniqueId: string
  rows: { employeeUniqueId: string; startDay: number }[]
  overwrite: boolean
}) =>
  run(
    `mutation ApplyShiftPattern($input: ApplyShiftPatternInput!) {
      applyShiftPattern(input: $input) { message }
    }`,
    "applyShiftPattern",
    { input }
  )

export const publishRoster = (uniqueId: string, note?: string) =>
  run(
    `mutation PublishRoster($uniqueId: String!, $note: String) {
      publishRoster(uniqueId: $uniqueId, note: $note) { message }
    }`,
    "publishRoster",
    { uniqueId, note: note || null }
  )

export const reopenRoster = (uniqueId: string, note: string) =>
  run(
    `mutation ReopenRoster($uniqueId: String!, $note: String!) {
      reopenRoster(uniqueId: $uniqueId, note: $note) { message }
    }`,
    "reopenRoster",
    { uniqueId, note }
  )

// ---------------------------------------------------------------------------
// Swaps

export type ShiftSwap = {
  uniqueId: string
  kind: SwapKind
  status: SwapStatus
  shift: RosterShift
  otherShift: RosterShift | null
  fromEmployee: EmployeeRef
  toEmployee: EmployeeRef
  reason: string
  requestedBy: string | null
  createdAt: string
  decidedBy: string | null
  decidedAt: string | null
  decisionNote: string | null
  canDecide: boolean
  canCancel: boolean
}

const SWAP_FIELDS = `uniqueId kind status shift { ${SHIFT_FIELDS} }
  otherShift { ${SHIFT_FIELDS} }
  fromEmployee { uniqueId employeeNumber fullName }
  toEmployee { uniqueId employeeNumber fullName }
  reason requestedBy createdAt decidedBy decidedAt decisionNote canDecide canCancel`

export type SwapFilter = {
  status?: SwapStatus
  rosterUniqueId?: string
  employeeUniqueId?: string
  awaitingMe?: boolean
}

export async function fetchShiftSwaps(
  filter: SwapFilter,
  pagination: PaginationInput
): Promise<Paginated<ShiftSwap>> {
  const data = await gql<{ getShiftSwaps: Paginated<ShiftSwap> }>(
    `query ShiftSwaps($pagination: PaginationInput, $filter: ShiftSwapFilterInput) {
      getShiftSwaps(pagination: $pagination, filter: $filter) {
        data { ${SWAP_FIELDS} } ${PAGE_FIELDS}
      }
    }`,
    { pagination, filter }
  )
  return data.getShiftSwaps
}

export const requestShiftSwap = (input: {
  kind: SwapKind
  shiftUniqueId: string
  otherShiftUniqueId?: string | null
  coverEmployeeUniqueId?: string | null
  reason: string
}) =>
  run(
    `mutation RequestShiftSwap($input: RequestShiftSwapInput!) {
      requestShiftSwap(input: $input) { message }
    }`,
    "requestShiftSwap",
    { input }
  )

export const approveShiftSwap = (uniqueId: string, note?: string) =>
  run(
    `mutation ApproveShiftSwap($uniqueId: String!, $note: String) {
      approveShiftSwap(uniqueId: $uniqueId, note: $note) { message }
    }`,
    "approveShiftSwap",
    { uniqueId, note: note || null }
  )

export const rejectShiftSwap = (uniqueId: string, note: string) =>
  run(
    `mutation RejectShiftSwap($uniqueId: String!, $note: String!) {
      rejectShiftSwap(uniqueId: $uniqueId, note: $note) { message }
    }`,
    "rejectShiftSwap",
    { uniqueId, note }
  )

export const cancelShiftSwap = (uniqueId: string) =>
  run(
    `mutation CancelShiftSwap($uniqueId: String!) {
      cancelShiftSwap(uniqueId: $uniqueId) { message }
    }`,
    "cancelShiftSwap",
    { uniqueId }
  )
