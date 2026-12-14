import { gql } from "./api"
import type { Paginated } from "./organisation"

/**
 * Salary scales and their grades (ORG-014). Mirrors
 * backend/src/organisation/salary_scales.rs.
 */

export const SCALE_KINDS = ["STEPPED", "BANDED"] as const
export type ScaleKind = (typeof SCALE_KINDS)[number]

export const PAY_FREQUENCIES = ["MONTHLY", "WEEKLY", "DAILY", "HOURLY"] as const
export type ScalePayFrequency = (typeof PAY_FREQUENCIES)[number]

/** A grade named on a position or contract. */
export type SalaryGradeRef = {
  uniqueId: string
  name: string
  scaleCode: string
  scaleName: string
}

export type SalaryStep = { step: number; amount: string }

export type SalaryGrade = {
  uniqueId: string
  name: string
  rank: number
  description: string | null
  minAmount: string | null
  maxAmount: string | null
  steps: SalaryStep[]
  isActive: boolean
  contractCount: number
  positionCount: number
  scaleUniqueId: string
  scaleCode: string
  scaleName: string
  kind: ScaleKind
  currency: string
  payFrequency: ScalePayFrequency
  isUsable: boolean
}

export type SalaryScale = {
  uniqueId: string
  code: string
  name: string
  kind: ScaleKind
  currency: string
  payFrequency: ScalePayFrequency
  reference: string | null
  effectiveFrom: string | null
  description: string | null
  isActive: boolean
  gradeCount: number
  contractCount: number
  positionCount: number
}

export type SalaryScaleDetail = SalaryScale & { grades: SalaryGrade[] }

const SCALE_FIELDS = `uniqueId code name kind currency payFrequency reference
  effectiveFrom description isActive gradeCount contractCount positionCount`

const GRADE_FIELDS = `uniqueId name rank description minAmount maxAmount
  steps { step amount } isActive contractCount positionCount scaleUniqueId
  scaleCode scaleName kind currency payFrequency isUsable`

const SCALE_PAGE_FIELDS = `total page limit totalPages hasNextPage hasPrevPage`

type Result = { message: string }

async function run(
  document: string,
  key: string,
  variables: Record<string, unknown>
): Promise<string> {
  const data = await gql<Record<string, Result>>(document, variables)
  return data[key].message
}

export async function fetchSalaryScales(
  filter: { search?: string; isActive?: boolean },
  pagination: { page?: number; limit?: number }
): Promise<Paginated<SalaryScale>> {
  const data = await gql<{ getSalaryScales: Paginated<SalaryScale> }>(
    `query GetSalaryScales($filter: SalaryScaleFilterInput, $pagination: PaginationInput) {
      getSalaryScales(filter: $filter, pagination: $pagination) {
        data { ${SCALE_FIELDS} }
        ${SCALE_PAGE_FIELDS}
      }
    }`,
    { filter, pagination }
  )
  return data.getSalaryScales
}

export async function fetchSalaryScale(
  uniqueId: string
): Promise<SalaryScaleDetail> {
  const data = await gql<{ getSalaryScale: SalaryScaleDetail }>(
    `query GetSalaryScale($uniqueId: String!) {
      getSalaryScale(uniqueId: $uniqueId) {
        ${SCALE_FIELDS}
        grades { ${GRADE_FIELDS} }
      }
    }`,
    { uniqueId }
  )
  return data.getSalaryScale
}

/** Grades new contracts and positions can use, by scale and rank. */
export async function fetchSalaryGradeOptions(): Promise<SalaryGrade[]> {
  const data = await gql<{ getSalaryGradeOptions: SalaryGrade[] }>(
    `query GetSalaryGradeOptions {
      getSalaryGradeOptions { ${GRADE_FIELDS} }
    }`
  )
  return data.getSalaryGradeOptions
}

export type SalaryScaleInput = {
  name: string
  kind: ScaleKind
  currency?: string
  payFrequency?: ScalePayFrequency
  reference?: string | null
  effectiveFrom?: string | null
  description?: string | null
}

export const createSalaryScale = (input: SalaryScaleInput) =>
  run(
    `mutation CreateSalaryScale($input: CreateSalaryScaleInput!) {
      createSalaryScale(input: $input) { message }
    }`,
    "createSalaryScale",
    { input }
  )

export const updateSalaryScale = (
  input: Partial<SalaryScaleInput> & { uniqueId: string; isActive?: boolean }
) =>
  run(
    `mutation UpdateSalaryScale($input: UpdateSalaryScaleInput!) {
      updateSalaryScale(input: $input) { message }
    }`,
    "updateSalaryScale",
    { input }
  )

export const deleteSalaryScale = (uniqueId: string) =>
  run(
    `mutation DeleteSalaryScale($uniqueId: String!) {
      deleteSalaryScale(uniqueId: $uniqueId) { message }
    }`,
    "deleteSalaryScale",
    { uniqueId }
  )

export type SalaryGradeInput = {
  name: string
  rank?: number | null
  description?: string | null
  minAmount?: string | null
  maxAmount?: string | null
  /** Amount of step 1, step 2 and so on */
  steps?: string[] | null
  isActive?: boolean
}

export const createSalaryGrade = (
  scaleUniqueId: string,
  input: SalaryGradeInput
) =>
  run(
    `mutation CreateSalaryGrade($scaleUniqueId: String!, $input: SalaryGradeInput!) {
      createSalaryGrade(scaleUniqueId: $scaleUniqueId, input: $input) { message }
    }`,
    "createSalaryGrade",
    { scaleUniqueId, input }
  )

export const updateSalaryGrade = (uniqueId: string, input: SalaryGradeInput) =>
  run(
    `mutation UpdateSalaryGrade($uniqueId: String!, $input: SalaryGradeInput!) {
      updateSalaryGrade(uniqueId: $uniqueId, input: $input) { message }
    }`,
    "updateSalaryGrade",
    { uniqueId, input }
  )

export const deleteSalaryGrade = (uniqueId: string) =>
  run(
    `mutation DeleteSalaryGrade($uniqueId: String!) {
      deleteSalaryGrade(uniqueId: $uniqueId) { message }
    }`,
    "deleteSalaryGrade",
    { uniqueId }
  )

/** "TGS D (TGS)" */
export function gradeLabel(grade: SalaryGradeRef): string {
  return `${grade.name} (${grade.scaleName})`
}
