/**
 * Approval flows: the ordered steps each kind of record goes through, who
 * decides the step a record is waiting on, and the signed-in user's inbox.
 */
import { gql } from "./api"

export const PROCESSES = [
  "LEAVE_REQUEST",
  "CONTRACT",
  "EXIT",
  "EMPLOYEE_CHANGE",
  "SHIFT_SWAP",
  "PAY_RUN",
  "ATTENDANCE_CORRECTION",
  "OVERTIME",
] as const
export type Process = (typeof PROCESSES)[number]

export const APPROVER_KINDS = [
  "LINE_MANAGER",
  "UNIT_HEAD",
  "ROLE",
  "USER",
  "PERMISSION",
] as const
export type ApproverKind = (typeof APPROVER_KINDS)[number]

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED"
export type StepStatus =
  "WAITING" | "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED"

export type ApprovalStep = {
  position: number
  name: string
  approverKind: ApproverKind
  approverLabel: string
  status: StepStatus
  /** Who may decide it, for steps not decided yet (up to eight names) */
  approvers: string[]
  approverCount: number
  /** Nobody was found as set up, so anyone who approves this kind of record may */
  fallback: boolean
  decidedBy: string | null
  decidedAt: string | null
  note: string | null
}

export type Approval = {
  uniqueId: string
  process: Process
  recordUniqueId: string
  status: ApprovalStatus
  summary: string
  subjectName: string | null
  link: string | null
  requestedBy: string | null
  createdAt: string
  completedAt: string | null
  currentStep: number | null
  steps: ApprovalStep[]
  canDecide: boolean
}

const APPROVAL_FIELDS = `uniqueId process recordUniqueId status summary subjectName link
  requestedBy createdAt completedAt currentStep canDecide
  steps { position name approverKind approverLabel status approvers approverCount
    fallback decidedBy decidedAt note }`

/** The latest approval run for a record, or null before it is submitted. */
export async function fetchApproval(
  process: Process,
  recordUniqueId: string
): Promise<Approval | null> {
  const data = await gql<{ getApproval: Approval | null }>(
    `query GetApproval($process: Process!, $record: String!) {
      getApproval(process: $process, recordUniqueId: $record) { ${APPROVAL_FIELDS} }
    }`,
    { process, record: recordUniqueId }
  )
  return data.getApproval
}

/** The latest run for each record, keyed by record. */
export async function fetchApprovals(
  process: Process,
  recordUniqueIds: string[]
): Promise<Record<string, Approval>> {
  if (recordUniqueIds.length === 0) return {}
  const data = await gql<{ getApprovals: Approval[] }>(
    `query GetApprovals($process: Process!, $records: [String!]!) {
      getApprovals(process: $process, recordUniqueIds: $records) { ${APPROVAL_FIELDS} }
    }`,
    { process, records: recordUniqueIds.slice(0, 200) }
  )
  return Object.fromEntries(data.getApprovals.map((a) => [a.recordUniqueId, a]))
}

/** Records waiting for the signed-in user, oldest first. */
export async function fetchMyApprovals(): Promise<Approval[]> {
  const data = await gql<{ getMyApprovals: Approval[] }>(
    `query GetMyApprovals { getMyApprovals { ${APPROVAL_FIELDS} } }`
  )
  return data.getMyApprovals
}

/** The step a run is waiting on. */
export function currentStep(approval: Approval | null | undefined) {
  if (!approval || approval.currentStep === null) return null
  return approval.steps.find((s) => s.position === approval.currentStep) ?? null
}

/**
 * Approves or sends back the record's current step through its own
 * mutation, so the record's rules (dates, balances, own-request checks) run
 * as they do on its page. Sending back needs a reason.
 */
export async function decideApproval(
  approval: Approval,
  approve: boolean,
  note: string | null
): Promise<string> {
  const record = approval.recordUniqueId
  const last = approval.currentStep === approval.steps.length
  const name: string = {
    LEAVE_REQUEST: approve ? "approveLeaveRequest" : "rejectLeaveRequest",
    // Contracts are reviewed until the last step, then approved.
    CONTRACT: approve
      ? last
        ? "approveContract"
        : "reviewContract"
      : "returnContract",
    EXIT: approve ? "approveExit" : "returnExit",
    EMPLOYEE_CHANGE: approve ? "approveEmployeeChange" : "rejectEmployeeChange",
    SHIFT_SWAP: approve ? "approveShiftSwap" : "rejectShiftSwap",
    PAY_RUN: approve ? "approvePayRun" : "returnPayRun",
    ATTENDANCE_CORRECTION: approve
      ? "approveAttendanceCorrection"
      : "rejectAttendanceCorrection",
    OVERTIME: approve ? "approveOvertime" : "rejectOvertime",
  }[approval.process]
  const required = !approve && approval.process !== "EMPLOYEE_CHANGE"
  const data = await gql<Record<string, { message: string }>>(
    `mutation Decide($id: String!, $note: ${required ? "String!" : "String"}) {
      ${name}(uniqueId: $id, note: $note) { message }
    }`,
    { id: record, note }
  )
  return data[name].message
}

// ---------------------------------------------------------------------------
// Setting flows up

export type FlowStep = {
  position: number
  name: string | null
  approverKind: ApproverKind
  role: { uniqueId: string; name: string } | null
  user: { uniqueId: string; name: string } | null
  label: string
}

export type ApprovalFlow = {
  process: Process
  title: string
  /** False while the process uses its built-in steps */
  custom: boolean
  description: string | null
  steps: FlowStep[]
  pendingCount: number
  updatedAt: string | null
}

export type FlowStepInput = {
  name: string | null
  approverKind: ApproverKind
  roleUniqueId: string | null
  userUniqueId: string | null
}

const FLOW_FIELDS = `process title custom description pendingCount updatedAt
  steps { position name approverKind label role { uniqueId name } user { uniqueId name } }`

export async function fetchApprovalFlows(): Promise<ApprovalFlow[]> {
  const data = await gql<{ getApprovalFlows: ApprovalFlow[] }>(
    `query GetApprovalFlows { getApprovalFlows { ${FLOW_FIELDS} } }`
  )
  return data.getApprovalFlows
}

export async function saveApprovalFlow(input: {
  process: Process
  description: string | null
  steps: FlowStepInput[]
}): Promise<string> {
  const data = await gql<{ saveApprovalFlow: { message: string } }>(
    `mutation SaveApprovalFlow($input: SaveApprovalFlowInput!) {
      saveApprovalFlow(input: $input) { message }
    }`,
    { input }
  )
  return data.saveApprovalFlow.message
}

export async function resetApprovalFlow(process: Process): Promise<string> {
  const data = await gql<{ resetApprovalFlow: { message: string } }>(
    `mutation ResetApprovalFlow($process: Process!) {
      resetApprovalFlow(process: $process) { message }
    }`,
    { process }
  )
  return data.resetApprovalFlow.message
}

/** Links a user account to its employee, or unlinks it with null. */
export async function setUserEmployee(
  userUniqueId: string,
  employeeUniqueId: string | null
): Promise<string> {
  const data = await gql<{ setUserEmployee: { message: string } }>(
    `mutation SetUserEmployee($user: String!, $employee: String) {
      setUserEmployee(userUniqueId: $user, employeeUniqueId: $employee) { message }
    }`,
    { user: userUniqueId, employee: employeeUniqueId }
  )
  return data.setUserEmployee.message
}

export async function setUnitHead(
  positionUniqueId: string,
  isHead: boolean
): Promise<string> {
  const data = await gql<{ setUnitHead: { message: string } }>(
    `mutation SetUnitHead($position: String!, $isHead: Boolean!) {
      setUnitHead(positionUniqueId: $position, isHead: $isHead) { message }
    }`,
    { position: positionUniqueId, isHead }
  )
  return data.setUnitHead.message
}
