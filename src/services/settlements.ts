import { gql } from "./api"
import type { SeparationReason } from "./employees"
import type { PayRunStatus } from "./payruns"

/** Final pay for an exit (PRD §15.2). Mirrors backend/src/exits/settlement.rs. */

export type SettlementStatus = "DRAFT" | "APPROVED" | "PAID"

export const EARNING_LINE_TYPES = [
  "LEAVE_PAY",
  "NOTICE_PAY",
  "SEVERANCE",
  "TRANSPORT",
  "OTHER_EARNING",
] as const
export const DEDUCTION_LINE_TYPES = [
  "NOTICE_RECOVERY",
  "LOAN_BALANCE",
  "OTHER_DEDUCTION",
] as const
export const SETTLEMENT_LINE_TYPES = [
  ...EARNING_LINE_TYPES,
  ...DEDUCTION_LINE_TYPES,
] as const
export type SettlementLineType = (typeof SETTLEMENT_LINE_TYPES)[number]

export const isDeduction = (type: SettlementLineType) =>
  (DEDUCTION_LINE_TYPES as readonly string[]).includes(type)

export type SettlementLine = {
  uniqueId: string
  type: SettlementLineType
  description: string
  quantity: string | null
  rate: string | null
  amount: string
  componentUniqueId: string | null
  componentName: string | null
  payItemUniqueId: string | null
  calculated: boolean
}

export type Settlement = {
  uniqueId: string
  exitUniqueId: string
  status: SettlementStatus
  payPeriod: string
  reason: SeparationReason
  hireDate: string
  lastWorkingDay: string
  serviceYears: number
  serviceMonths: number
  noticeShortfallDays: number | null
  contractNumber: string | null
  basicSalary: string
  currency: string | null
  dailyRate: string
  leaveDays: string
  note: string | null
  lines: SettlementLine[]
  totalEarnings: string
  totalDeductions: string
  netBeforeTax: string
  preparedBy: string | null
  updatedAt: string
  approvedBy: string | null
  approvedAt: string | null
  paidAt: string | null
  payRunUniqueId: string | null
  runNumber: string | null
  runStatus: PayRunStatus | null
  payslipUniqueId: string | null
  canEdit: boolean
  canApprove: boolean
  canReturn: boolean
  canDelete: boolean
}

export type SettlementInput = {
  payPeriod?: string | null
  leaveDays?: string | null
  note?: string | null
}

export type SettlementLineInput = {
  type: SettlementLineType
  description: string
  quantity?: string | null
  rate?: string | null
  amount: string
  componentUniqueId?: string | null
  payItemUniqueId?: string | null
}

const FIELDS = `uniqueId exitUniqueId status payPeriod reason hireDate lastWorkingDay
  serviceYears serviceMonths noticeShortfallDays contractNumber basicSalary currency
  dailyRate leaveDays note totalEarnings totalDeductions netBeforeTax preparedBy updatedAt
  approvedBy approvedAt paidAt payRunUniqueId runNumber runStatus payslipUniqueId
  canEdit canApprove canReturn canDelete
  lines { uniqueId type description quantity rate amount componentUniqueId componentName
    payItemUniqueId calculated }`

export async function fetchExitSettlement(
  exitUniqueId: string
): Promise<Settlement | null> {
  const data = await gql<{ getExitSettlement: Settlement | null }>(
    `query GetExitSettlement($exitUniqueId: String!) {
      getExitSettlement(exitUniqueId: $exitUniqueId) { ${FIELDS} }
    }`,
    { exitUniqueId }
  )
  return data.getExitSettlement
}

type Response = { message: string; data: Settlement }

async function mutate(
  document: string,
  name: string,
  variables: Record<string, unknown>
): Promise<string> {
  const data = await gql<Record<string, Response>>(document, variables)
  return data[name].message
}

export const createExitSettlement = (
  exitUniqueId: string,
  input: SettlementInput
) =>
  mutate(
    `mutation CreateExitSettlement($exitUniqueId: String!, $input: SettlementInput!) {
      createExitSettlement(exitUniqueId: $exitUniqueId, input: $input) { message data { uniqueId } }
    }`,
    "createExitSettlement",
    { exitUniqueId, input }
  )

export const updateExitSettlement = (
  uniqueId: string,
  input: SettlementInput
) =>
  mutate(
    `mutation UpdateExitSettlement($uniqueId: String!, $input: SettlementInput!) {
      updateExitSettlement(uniqueId: $uniqueId, input: $input) { message data { uniqueId } }
    }`,
    "updateExitSettlement",
    { uniqueId, input }
  )

export const addExitSettlementLine = (
  settlementUniqueId: string,
  input: SettlementLineInput
) =>
  mutate(
    `mutation AddExitSettlementLine($settlementUniqueId: String!, $input: SettlementLineInput!) {
      addExitSettlementLine(settlementUniqueId: $settlementUniqueId, input: $input) {
        message data { uniqueId }
      }
    }`,
    "addExitSettlementLine",
    { settlementUniqueId, input }
  )

export const updateExitSettlementLine = (
  uniqueId: string,
  input: SettlementLineInput
) =>
  mutate(
    `mutation UpdateExitSettlementLine($uniqueId: String!, $input: SettlementLineInput!) {
      updateExitSettlementLine(uniqueId: $uniqueId, input: $input) { message data { uniqueId } }
    }`,
    "updateExitSettlementLine",
    { uniqueId, input }
  )

export const deleteExitSettlementLine = (uniqueId: string) =>
  mutate(
    `mutation DeleteExitSettlementLine($uniqueId: String!) {
      deleteExitSettlementLine(uniqueId: $uniqueId) { message data { uniqueId } }
    }`,
    "deleteExitSettlementLine",
    { uniqueId }
  )

export const approveExitSettlement = (uniqueId: string, note: string | null) =>
  mutate(
    `mutation ApproveExitSettlement($uniqueId: String!, $note: String) {
      approveExitSettlement(uniqueId: $uniqueId, note: $note) { message data { uniqueId } }
    }`,
    "approveExitSettlement",
    { uniqueId, note }
  )

export const returnExitSettlement = (uniqueId: string, note: string) =>
  mutate(
    `mutation ReturnExitSettlement($uniqueId: String!, $note: String!) {
      returnExitSettlement(uniqueId: $uniqueId, note: $note) { message data { uniqueId } }
    }`,
    "returnExitSettlement",
    { uniqueId, note }
  )

export async function deleteExitSettlement(uniqueId: string): Promise<string> {
  const data = await gql<{ deleteExitSettlement: { message: string } }>(
    `mutation DeleteExitSettlement($uniqueId: String!) {
      deleteExitSettlement(uniqueId: $uniqueId) { message }
    }`,
    { uniqueId }
  )
  return data.deleteExitSettlement.message
}
