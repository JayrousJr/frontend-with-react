import { gql } from "./api"
import type { Paginated } from "./organisation"
import type {
  PayComponentTotal,
  PayLine,
  PayPreview,
  PayWarning,
} from "./payroll"

/**
 * Pay runs: a month taken from calculation through approval and posting
 * to payment, with its payslips, journal and schedules. Mirrors
 * backend/src/payroll/runs.rs.
 */

export const PAY_RUN_STATUSES = [
  "CALCULATED",
  "UNDER_REVIEW",
  "APPROVED",
  "POSTED",
  "PAID",
  "REVERSED",
  "CANCELLED",
] as const
export type PayRunStatus = (typeof PAY_RUN_STATUSES)[number]

export type PayRunAction =
  | "CALCULATED"
  | "RECALCULATED"
  | "SUBMITTED"
  | "APPROVED"
  | "FULLY_APPROVED"
  | "RETURNED"
  | "POSTED"
  | "PAID"
  | "REVERSED"
  | "CANCELLED"

export type PayRun = {
  uniqueId: string
  runNumber: string
  period: string
  periodStart: string
  periodEnd: string
  status: PayRunStatus
  currency: string
  headcount: number
  gross: string
  totalDeductions: string
  net: string
  employerContributions: string
  employerCost: string
  warnings: PayWarning[]
  flaggedCount: number
  approvalsRequired: number
  approvalCount: number
  note: string | null
  calculatedAt: string
  calculatedBy: string | null
  submittedAt: string | null
  submittedBy: string | null
  approvedAt: string | null
  postedAt: string | null
  postedBy: string | null
  paidAt: string | null
  paidBy: string | null
  paidOn: string | null
  paymentReference: string | null
  reversedAt: string | null
  reversedBy: string | null
  cancelledAt: string | null
  cancelledBy: string | null
  canRecalculate: boolean
  canSubmit: boolean
  canApprove: boolean
  canReturn: boolean
  canPost: boolean
  canMarkPaid: boolean
  canReverse: boolean
  canCancel: boolean
}

export type PayslipRow = {
  uniqueId: string
  employeeUniqueId: string
  employeeNumber: string
  employeeName: string
  positionTitle: string | null
  daysPaid: number
  daysInPeriod: number
  gross: string
  totalDeductions: string
  net: string
  employerCost: string
  warnings: PayWarning[]
}

export type JournalLine = {
  position: number
  isReversal: boolean
  account: string
  /** Component code, BASIC or NET */
  code: string
  description: string
  debit: string
  credit: string
}

export type PayRunEvent = {
  action: PayRunAction
  fromStatus: PayRunStatus | null
  toStatus: PayRunStatus
  note: string | null
  actor: string | null
  createdAt: string
}

export type StatutorySchedule = {
  code: string
  name: string
  authority: string | null
  employeeTotal: string
  employerTotal: string
  rows: {
    employeeNumber: string
    employeeName: string
    tin: string | null
    pensionNumber: string | null
    membershipNumber: string | null
    base: string | null
    employeeAmount: string
    employerAmount: string
  }[]
}

export type BankScheduleRow = {
  employeeNumber: string
  employeeName: string
  bankName: string | null
  bankBranch: string | null
  bankAccountName: string | null
  bankAccountNumber: string | null
  net: string
}

export type PayRunDetail = PayRun & {
  payslips: PayslipRow[]
  components: PayComponentTotal[]
  journal: JournalLine[]
  events: PayRunEvent[]
  statutorySchedules: StatutorySchedule[]
  bankSchedule: BankScheduleRow[]
}

export type PayslipDetail = Omit<
  PayPreview,
  "period" | "periodStart" | "periodEnd" | "lines"
> & {
  uniqueId: string
  payRunUniqueId: string
  runNumber: string
  runStatus: PayRunStatus
  period: string
  periodStart: string
  periodEnd: string
  paidOn: string | null
  tin: string | null
  pensionScheme: string | null
  pensionNumber: string | null
  bankName: string | null
  bankAccountNumber: string | null
  lines: PayLine[]
}

export type EmployeePayslip = {
  uniqueId: string
  payRunUniqueId: string
  runNumber: string
  runStatus: PayRunStatus
  period: string
  paidOn: string | null
  gross: string
  totalDeductions: string
  net: string
}

const RUN_FIELDS = `uniqueId runNumber period periodStart periodEnd status currency
  headcount gross totalDeductions net employerContributions employerCost
  warnings { code subject } flaggedCount approvalsRequired approvalCount note
  calculatedAt calculatedBy submittedAt submittedBy approvedAt postedAt postedBy
  paidAt paidBy paidOn paymentReference reversedAt reversedBy cancelledAt
  cancelledBy canRecalculate canSubmit canApprove canReturn canPost canMarkPaid
  canReverse canCancel`

export type PayRunFilter = { status?: PayRunStatus; year?: number }

export async function fetchPayRuns(
  filter: PayRunFilter,
  pagination: { page: number; limit: number }
): Promise<Paginated<PayRun>> {
  const data = await gql<{ getPayRuns: Paginated<PayRun> }>(
    `query GetPayRuns($filter: PayRunFilterInput, $pagination: PaginationInput) {
      getPayRuns(filter: $filter, pagination: $pagination) {
        data { ${RUN_FIELDS} }
        total page limit totalPages hasNextPage hasPrevPage
      }
    }`,
    { filter, pagination }
  )
  return data.getPayRuns
}

export async function fetchPayRun(uniqueId: string): Promise<PayRunDetail> {
  const data = await gql<{ getPayRun: PayRunDetail }>(
    `query GetPayRun($uniqueId: String!) {
      getPayRun(uniqueId: $uniqueId) {
        ${RUN_FIELDS}
        payslips {
          uniqueId employeeUniqueId employeeNumber employeeName positionTitle
          daysPaid daysInPeriod gross totalDeductions net employerCost
          warnings { code subject }
        }
        components { section code name amount count }
        journal { position isReversal account code description debit credit }
        events { action fromStatus toStatus note actor createdAt }
        statutorySchedules {
          code name authority employeeTotal employerTotal
          rows {
            employeeNumber employeeName tin pensionNumber membershipNumber base
            employeeAmount employerAmount
          }
        }
        bankSchedule {
          employeeNumber employeeName bankName bankBranch bankAccountName
          bankAccountNumber net
        }
      }
    }`,
    { uniqueId }
  )
  return data.getPayRun
}

export async function fetchPayslip(uniqueId: string): Promise<PayslipDetail> {
  const data = await gql<{ getPayslip: PayslipDetail }>(
    `query GetPayslip($uniqueId: String!) {
      getPayslip(uniqueId: $uniqueId) {
        uniqueId payRunUniqueId runNumber runStatus period periodStart periodEnd
        paidOn employeeUniqueId employeeNumber employeeName positionTitle
        contractNumber tin pensionScheme pensionNumber bankName bankAccountNumber
        currency daysPaid daysInPeriod
        lines { section code name amount baseKind base rate method version limited }
        bases { basic gross taxableEarnings taxable pensionable wcf sdl }
        gross totalDeductions net employerContributions employerCost
        warnings { code subject }
      }
    }`,
    { uniqueId }
  )
  return data.getPayslip
}

export async function fetchEmployeePayslips(
  employeeUniqueId: string
): Promise<EmployeePayslip[]> {
  const data = await gql<{ getEmployeePayslips: EmployeePayslip[] }>(
    `query GetEmployeePayslips($employeeUniqueId: String!) {
      getEmployeePayslips(employeeUniqueId: $employeeUniqueId) {
        uniqueId payRunUniqueId runNumber runStatus period paidOn gross
        totalDeductions net
      }
    }`,
    { employeeUniqueId }
  )
  return data.getEmployeePayslips
}

type RunResult = { message: string; data: { uniqueId: string } }

async function step(
  document: string,
  key: string,
  variables: Record<string, unknown>
): Promise<RunResult> {
  const data = await gql<Record<string, RunResult>>(document, variables)
  return data[key]
}

export const createPayRun = (period: string, note: string | null) =>
  step(
    `mutation CreatePayRun($period: String!, $note: String) {
      createPayRun(period: $period, note: $note) { message data { uniqueId } }
    }`,
    "createPayRun",
    { period, note }
  )

export const recalculatePayRun = (uniqueId: string) =>
  step(
    `mutation RecalculatePayRun($uniqueId: String!) {
      recalculatePayRun(uniqueId: $uniqueId) { message data { uniqueId } }
    }`,
    "recalculatePayRun",
    { uniqueId }
  )

/** The steps that take only a note. */
export const PAY_RUN_STEPS = [
  "submit",
  "approve",
  "return",
  "post",
  "reverse",
  "cancel",
] as const
export type PayRunStep = (typeof PAY_RUN_STEPS)[number]

/** Steps that refuse an empty note. */
export const STEPS_NEEDING_NOTE: readonly PayRunStep[] = [
  "return",
  "reverse",
  "cancel",
]

const STEP_DOCUMENTS: Record<PayRunStep, string> = {
  submit: `mutation SubmitPayRun($uniqueId: String!, $note: String) {
    submitPayRun(uniqueId: $uniqueId, note: $note) { message data { uniqueId } }
  }`,
  approve: `mutation ApprovePayRun($uniqueId: String!, $note: String) {
    approvePayRun(uniqueId: $uniqueId, note: $note) { message data { uniqueId } }
  }`,
  return: `mutation ReturnPayRun($uniqueId: String!, $note: String!) {
    returnPayRun(uniqueId: $uniqueId, note: $note) { message data { uniqueId } }
  }`,
  post: `mutation PostPayRun($uniqueId: String!, $note: String) {
    postPayRun(uniqueId: $uniqueId, note: $note) { message data { uniqueId } }
  }`,
  reverse: `mutation ReversePayRun($uniqueId: String!, $note: String!) {
    reversePayRun(uniqueId: $uniqueId, note: $note) { message data { uniqueId } }
  }`,
  cancel: `mutation CancelPayRun($uniqueId: String!, $note: String!) {
    cancelPayRun(uniqueId: $uniqueId, note: $note) { message data { uniqueId } }
  }`,
}

export async function runPayRunStep(
  name: PayRunStep,
  uniqueId: string,
  note: string | null
): Promise<string> {
  const result = await step(STEP_DOCUMENTS[name], `${name}PayRun`, {
    uniqueId,
    note: STEPS_NEEDING_NOTE.includes(name) ? (note ?? "") : note,
  })
  return result.message
}

export async function markPayRunPaid(input: {
  uniqueId: string
  paidOn: string
  paymentReference: string
  note: string | null
}): Promise<string> {
  const result = await step(
    `mutation MarkPayRunPaid($uniqueId: String!, $paidOn: Date!,
      $paymentReference: String!, $note: String) {
      markPayRunPaid(uniqueId: $uniqueId, paidOn: $paidOn,
        paymentReference: $paymentReference, note: $note) { message data { uniqueId } }
    }`,
    "markPayRunPaid",
    input
  )
  return result.message
}
