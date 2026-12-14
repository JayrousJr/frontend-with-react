import { gql } from "./api"

export type SalarySource = "CONTRACT" | "RECORDED"
export type SalaryChange =
  "START" | "INCREASE" | "DECREASE" | "REGRADE" | "CURRENCY"

/** One period at one salary (EMP-008). */
export type SalaryHistoryEntry = {
  source: SalarySource
  uniqueId: string
  effectiveFrom: string
  effectiveTo: string | null
  basicSalary: string
  currency: string
  allowances: string | null
  scaleName: string | null
  grade: string | null
  step: number | null
  positionTitle: string | null
  change: SalaryChange
  changeAmount: string | null
  changePercent: string | null
  reason: string | null
  newContract: boolean
  contractUniqueId: string | null
  contractNumber: string | null
  contractVersion: number | null
  upcoming: boolean
  note: string | null
}

const FIELDS = `source uniqueId effectiveFrom effectiveTo basicSalary currency allowances
  scaleName grade step positionTitle change changeAmount changePercent reason newContract
  contractUniqueId contractNumber contractVersion upcoming note`

/** Newest first: contract versions and salaries recorded from before the system. */
export async function fetchSalaryHistory(
  employeeUniqueId: string
): Promise<SalaryHistoryEntry[]> {
  const data = await gql<{ getSalaryHistory: SalaryHistoryEntry[] }>(
    `query GetSalaryHistory($employeeUniqueId: String!) {
      getSalaryHistory(employeeUniqueId: $employeeUniqueId) { ${FIELDS} }
    }`,
    { employeeUniqueId }
  )
  return data.getSalaryHistory
}

export type SalaryRecordInput = {
  effectiveFrom: string
  basicSalary: string
  currency?: string | null
  grade: string | null
  positionTitle: string | null
  reason: string | null
  note: string | null
}

export const SALARY_RECORD_FIELDS = [
  "effectiveFrom",
  "basicSalary",
  "currency",
  "grade",
  "positionTitle",
  "reason",
  "note",
] as const

type Message = { message: string }

export async function createSalaryRecord(
  employeeUniqueId: string,
  input: SalaryRecordInput
) {
  const data = await gql<{ createSalaryRecord: Message }>(
    `mutation CreateSalaryRecord($input: CreateSalaryRecordInput!) {
      createSalaryRecord(input: $input) { message }
    }`,
    { input: { ...input, employeeUniqueId } }
  )
  return data.createSalaryRecord.message
}

export async function updateSalaryRecord(
  input: SalaryRecordInput & { uniqueId: string }
) {
  const data = await gql<{ updateSalaryRecord: Message }>(
    `mutation UpdateSalaryRecord($input: UpdateSalaryRecordInput!) {
      updateSalaryRecord(input: $input) { message }
    }`,
    { input }
  )
  return data.updateSalaryRecord.message
}

export async function deleteSalaryRecord(uniqueId: string) {
  const data = await gql<{ deleteSalaryRecord: Message }>(
    `mutation DeleteSalaryRecord($uniqueId: String!) {
      deleteSalaryRecord(uniqueId: $uniqueId) { message }
    }`,
    { uniqueId }
  )
  return data.deleteSalaryRecord.message
}
