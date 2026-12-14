import type { AuditLog } from "@/components/history-sheet"
import { gql } from "./api"
import type { SalaryGradeRef } from "./salary-scales"
import {
  GET_AUDIT_LOGS,
  GET_COST_CENTRES,
  GET_ORG_UNIT,
  GET_ORG_UNITS,
  GET_ORG_UNIT_TYPES,
  GET_ORGANISATION_OPTIONS,
  GET_POSITIONS,
} from "./queries"
import {
  CLOSE_ORG_UNIT,
  CLOSE_POSITION,
  CREATE_COST_CENTRE,
  CREATE_ORG_UNIT,
  CREATE_ORG_UNIT_TYPE,
  CREATE_POSITION,
  DELETE_COST_CENTRE,
  DELETE_ORG_UNIT,
  DELETE_ORG_UNIT_TYPE,
  DELETE_POSITION,
  REOPEN_ORG_UNIT,
  REOPEN_POSITION,
  UPDATE_COST_CENTRE,
  UPDATE_ORG_UNIT,
  UPDATE_ORG_UNIT_TYPE,
  UPDATE_POSITION,
} from "./mutations"

/**
 * Organisation structure: the hierarchy's levels, the unit tree, positions
 * and cost centres. Mirrors backend/src/organisation. Dates are plain
 * calendar dates ("2026-07-01"), not timestamps.
 */

export type NamedRef = {
  uniqueId: string
  code: string | null
  name: string
}

export type RecordStatus = "OPEN" | "CLOSED" | "ALL"

export type OrgUnitType = {
  uniqueId: string
  name: string
  description: string | null
  level: number
  isLegalEntity: boolean
  isActive: boolean
  unitCount: number
}

export type OrgUnit = {
  uniqueId: string
  code: string
  name: string
  description: string | null
  type: Pick<OrgUnitType, "uniqueId" | "name" | "level" | "isLegalEntity">
  parent: NamedRef | null
  costCentre: NamedRef | null
  effectiveFrom: string
  effectiveTo: string | null
  isOpen: boolean
  childCount: number
  positionCount: number
  approvedHeadcount: number
}

export type OrgUnitDetail = OrgUnit & { path: NamedRef[] }

export type Position = {
  uniqueId: string
  code: string
  title: string
  description: string | null
  orgUnit: NamedRef
  /** The supervising position; `name` is its title */
  reportsTo: NamedRef | null
  costCentre: NamedRef | null
  /** Scheme of service the position belongs to (public sector) */
  cadre: NamedRef | null
  /** The salary grade the position is established at */
  salaryGrade: SalaryGradeRef | null
  approvedHeadcount: number
  effectiveFrom: string
  effectiveTo: string | null
  isOpen: boolean
  /** Heads its unit: unit head approval steps go to whoever holds it */
  isUnitHead: boolean
  directReportCount: number
  /** Substantive holders today; acting holders do not count */
  filledCount: number
}

export type CostCentre = {
  uniqueId: string
  code: string
  name: string
  description: string | null
  isActive: boolean
  usageCount: number
}

export type { AuditLog } from "@/components/history-sheet"

export type Paginated<T> = {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

type PaginationInput = { page?: number; limit?: number }

export type OrgUnitFilter = {
  parentUniqueId?: string
  rootsOnly?: boolean
  typeUniqueId?: string
  search?: string
  status?: RecordStatus
}

export type PositionFilter = {
  orgUnitUniqueId?: string
  includeSubunits?: boolean
  reportsToUniqueId?: string
  search?: string
  status?: RecordStatus
}

export type CostCentreFilter = {
  search?: string
  isActive?: boolean
}

/** Every choice the organisation forms offer, loaded in one request. */
export type OrganisationOptions = {
  units: NamedRef[]
  positions: NamedRef[]
  costCentres: NamedRef[]
  cadres: NamedRef[]
  grades: SalaryGradeRef[]
  types: Pick<OrgUnitType, "uniqueId" | "name" | "level" | "isActive">[]
}

type MutationResult = { message: string; data: { uniqueId: string } }
type MessageResult = { message: string }

// Queries

export async function fetchOrgUnitTypes(): Promise<OrgUnitType[]> {
  const data = await gql<{ getOrgUnitTypes: OrgUnitType[] }>(GET_ORG_UNIT_TYPES)
  return data.getOrgUnitTypes
}

export async function fetchOrgUnits(
  filter: OrgUnitFilter,
  pagination: PaginationInput = { page: 1, limit: 100 }
): Promise<Paginated<OrgUnit>> {
  const data = await gql<{ getOrgUnits: Paginated<OrgUnit> }>(GET_ORG_UNITS, {
    filter,
    pagination,
  })
  return data.getOrgUnits
}

export async function fetchOrgUnit(uniqueId: string): Promise<OrgUnitDetail> {
  const data = await gql<{ getOrgUnit: OrgUnitDetail }>(GET_ORG_UNIT, {
    uniqueId,
  })
  return data.getOrgUnit
}

export async function fetchPositions(
  filter: PositionFilter,
  pagination: PaginationInput = { page: 1, limit: 100 }
): Promise<Paginated<Position>> {
  const data = await gql<{ getPositions: Paginated<Position> }>(GET_POSITIONS, {
    filter,
    pagination,
  })
  return data.getPositions
}

export async function fetchCostCentres(
  filter: CostCentreFilter,
  pagination: PaginationInput
): Promise<Paginated<CostCentre>> {
  const data = await gql<{ getCostCentres: Paginated<CostCentre> }>(
    GET_COST_CENTRES,
    { filter, pagination }
  )
  return data.getCostCentres
}

export async function fetchOrganisationOptions(): Promise<OrganisationOptions> {
  const data = await gql<{
    getOrgUnitOptions: NamedRef[]
    getPositionOptions: NamedRef[]
    getCostCentreOptions: NamedRef[]
    getCadreOptions: NamedRef[]
    getSalaryGradeOptions: SalaryGradeRef[]
    getOrgUnitTypes: OrganisationOptions["types"]
  }>(GET_ORGANISATION_OPTIONS)
  return {
    units: data.getOrgUnitOptions,
    positions: data.getPositionOptions,
    costCentres: data.getCostCentreOptions,
    cadres: data.getCadreOptions,
    grades: data.getSalaryGradeOptions,
    types: data.getOrgUnitTypes,
  }
}

/** A record's change history, newest first. `entity` is e.g. "OrgUnit". */
export async function fetchAuditLogs(
  entity: string,
  uniqueId: string
): Promise<AuditLog[]> {
  const data = await gql<{ getAuditLogs: { data: AuditLog[] } }>(
    GET_AUDIT_LOGS,
    { entity, uniqueId, pagination: { page: 1, limit: 50 } }
  )
  return data.getAuditLogs.data
}

// Mutations. Each returns the server's translated success message.

async function run<K extends string>(
  document: string,
  key: K,
  variables: Record<string, unknown>
): Promise<string> {
  const data = await gql<Record<K, MutationResult | MessageResult>>(
    document,
    variables
  )
  return data[key].message
}

export type OrgUnitTypeInput = {
  name: string
  description?: string | null
  level: number
  isLegalEntity: boolean
}

export const createOrgUnitType = (input: OrgUnitTypeInput) =>
  run(CREATE_ORG_UNIT_TYPE, "createOrgUnitType", { input })

export const updateOrgUnitType = (
  input: Partial<OrgUnitTypeInput> & { uniqueId: string; isActive?: boolean }
) => run(UPDATE_ORG_UNIT_TYPE, "updateOrgUnitType", { input })

export const deleteOrgUnitType = (uniqueId: string) =>
  run(DELETE_ORG_UNIT_TYPE, "deleteOrgUnitType", { uniqueId })

export type CostCentreInput = {
  /** Generated by the server when left out */
  code?: string
  name: string
  description?: string | null
}

export const createCostCentre = (input: CostCentreInput) =>
  run(CREATE_COST_CENTRE, "createCostCentre", { input })

export const updateCostCentre = (
  input: Partial<CostCentreInput> & { uniqueId: string; isActive?: boolean }
) => run(UPDATE_COST_CENTRE, "updateCostCentre", { input })

export const deleteCostCentre = (uniqueId: string) =>
  run(DELETE_COST_CENTRE, "deleteCostCentre", { uniqueId })

export type OrgUnitInput = {
  /** Generated by the server when left out */
  code?: string
  name: string
  description?: string | null
  typeUniqueId: string
  parentUniqueId?: string | null
  costCentreUniqueId?: string | null
  effectiveFrom?: string
}

export const createOrgUnit = (input: OrgUnitInput) =>
  run(CREATE_ORG_UNIT, "createOrgUnit", { input })

export const updateOrgUnit = (
  input: Partial<OrgUnitInput> & { uniqueId: string }
) => run(UPDATE_ORG_UNIT, "updateOrgUnit", { input })

export const closeOrgUnit = (uniqueId: string, effectiveTo: string) =>
  run(CLOSE_ORG_UNIT, "closeOrgUnit", { uniqueId, effectiveTo })

export const reopenOrgUnit = (uniqueId: string) =>
  run(REOPEN_ORG_UNIT, "reopenOrgUnit", { uniqueId })

export const deleteOrgUnit = (uniqueId: string) =>
  run(DELETE_ORG_UNIT, "deleteOrgUnit", { uniqueId })

export type PositionInput = {
  /** Generated by the server when left out */
  code?: string
  title: string
  description?: string | null
  orgUnitUniqueId: string
  reportsToUniqueId?: string | null
  costCentreUniqueId?: string | null
  cadreUniqueId?: string | null
  salaryGradeUniqueId?: string | null
  approvedHeadcount: number
  effectiveFrom?: string
}

export const createPosition = (input: PositionInput) =>
  run(CREATE_POSITION, "createPosition", { input })

export const updatePosition = (
  input: Partial<PositionInput> & { uniqueId: string }
) => run(UPDATE_POSITION, "updatePosition", { input })

export const closePosition = (uniqueId: string, effectiveTo: string) =>
  run(CLOSE_POSITION, "closePosition", { uniqueId, effectiveTo })

export const reopenPosition = (uniqueId: string) =>
  run(REOPEN_POSITION, "reopenPosition", { uniqueId })

export const deletePosition = (uniqueId: string) =>
  run(DELETE_POSITION, "deletePosition", { uniqueId })
