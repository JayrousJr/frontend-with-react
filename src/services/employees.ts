import { gql } from "./api"
import type { Ward } from "./locations"
import {
  CANCEL_ASSIGNMENT,
  CANCEL_SEPARATION,
  CREATE_EMPLOYEE,
  CREATE_EMPLOYEE_CONTACT,
  DELETE_EMPLOYEE,
  DELETE_EMPLOYEE_CONTACT,
  END_ACTING_ASSIGNMENT,
  RECORD_MOVEMENT,
  REHIRE_EMPLOYEE,
  SEPARATE_EMPLOYEE,
  UPDATE_EMPLOYEE,
  UPDATE_EMPLOYEE_CONTACT,
  UPDATE_EMPLOYMENT,
} from "./mutations"
import type { NamedRef, Paginated } from "./organisation"
import {
  FIND_EMPLOYEE_DUPLICATES,
  GET_EMPLOYEE,
  GET_EMPLOYEE_OPTIONS,
  GET_EMPLOYEES,
} from "./queries"

/**
 * Employees, their employment episodes, placements and contacts. Mirrors
 * backend/src/employees. Dates are calendar dates ("2026-07-01").
 */

export const EMPLOYEE_STATUSES = ["ACTIVE", "PENDING", "SEPARATED"] as const
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number]

export const EMPLOYMENT_TYPES = [
  "PERMANENT",
  "FIXED_TERM",
  "SPECIFIC_TASK",
  "PART_TIME",
  "SEASONAL",
  "CASUAL",
  "INTERNSHIP",
] as const
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number]

export const GENDERS = ["MALE", "FEMALE"] as const
export type Gender = (typeof GENDERS)[number]

export const MARITAL_STATUSES = [
  "SINGLE",
  "MARRIED",
  "DIVORCED",
  "WIDOWED",
  "SEPARATED",
] as const
export type MaritalStatus = (typeof MARITAL_STATUSES)[number]

export const PENSION_SCHEMES = ["NSSF", "PSSSF", "OTHER"] as const
export type PensionScheme = (typeof PENSION_SCHEMES)[number]

/** Every way an employment can end (PRD §15.1). */
export const SEPARATION_REASONS = [
  "RESIGNATION",
  "END_OF_CONTRACT",
  "RETIREMENT",
  "EARLY_RETIREMENT",
  "MEDICAL_RETIREMENT",
  "TERMINATION",
  "PROBATION_NOT_CONFIRMED",
  "DISMISSAL",
  "REDUNDANCY",
  "MUTUAL_AGREEMENT",
  "ABSCONDED",
  "TRANSFER_OUT",
  "PUBLIC_INTEREST",
  "DEATH",
  "OTHER",
] as const
export type SeparationReason = (typeof SEPARATION_REASONS)[number]

/** Reasons a movement can give; APPOINTMENT only opens an episode. */
export const MOVEMENT_REASONS = [
  "TRANSFER",
  "PROMOTION",
  "DEMOTION",
  "REDESIGNATION",
  "ACTING",
] as const
export type AssignmentReason = (typeof MOVEMENT_REASONS)[number] | "APPOINTMENT"

export const RELATIONSHIPS = [
  "SPOUSE",
  "PARENT",
  "CHILD",
  "SIBLING",
  "GUARDIAN",
  "RELATIVE",
  "FRIEND",
  "OTHER",
] as const
export type Relationship = (typeof RELATIONSHIPS)[number]

export const WORK_STATUSES = [
  "ON_LEAVE",
  "SICK_LEAVE",
  "STUDY_LEAVE",
  "SUSPENDED",
  "SECONDED",
] as const
/** AT_WORK when no recorded period covers today */
export type WorkStatus = (typeof WORK_STATUSES)[number] | "AT_WORK"

export const EMPLOYEE_SORTS = ["NAME", "EMPLOYEE_NUMBER", "HIRE_DATE"] as const
export type EmployeeSort = (typeof EMPLOYEE_SORTS)[number]

export type EmployeeRef = {
  uniqueId: string
  employeeNumber: string
  fullName: string
}

/** A row of the employee list. */
export type EmployeeSummary = {
  uniqueId: string
  employeeNumber: string
  firstName: string
  middleName: string | null
  lastName: string
  preferredName: string | null
  fullName: string
  status: EmployeeStatus
  employmentType: EmploymentType | null
  hireDate: string | null
  endDate: string | null
  phone: string | null
  workEmail: string | null
  workStatus: WorkStatus
  /** The substantive position held today, last held, or about to start */
  position: NamedRef | null
  orgUnit: NamedRef | null
}

export type Employee = EmployeeSummary & {
  dateOfBirth: string
  gender: Gender | null
  maritalStatus: MaritalStatus | null
  nationality: string
  /** Identity numbers are masked ("•••• 6789") when identifiersMasked */
  nidaNumber: string | null
  passportNumber: string | null
  tin: string | null
  pensionScheme: PensionScheme | null
  pensionNumber: string | null
  heslbIndexNumber: string | null
  identifiersMasked: boolean
  personalEmail: string | null
  residentialAddress: string | null
  postalAddress: string | null
  /** For leave fares */
  homeWard?: Ward | null
  bankName: string | null
  bankBranch: string | null
  bankAccountName: string | null
  /** Masked like the identity numbers */
  bankAccountNumber: string | null
  heslbBeneficiary: boolean
  employmentUniqueId: string | null
  probationEndDate: string | null
  confirmationDate: string | null
  workLocation: NamedRef | null
  costCentre: NamedRef | null
  retirementDate: string | null
  employer: NamedRef | null
  manager: EmployeeRef | null
  createdAt: string
  updatedAt: string
}

export type Assignment = {
  uniqueId: string
  kind: "SUBSTANTIVE" | "ACTING"
  reason: AssignmentReason
  position: NamedRef
  orgUnit: NamedRef
  effectiveFrom: string
  effectiveTo: string | null
  note: string | null
  appointmentAuthority: string | null
  isCurrent: boolean
}

export type Employment = {
  uniqueId: string
  employmentType: EmploymentType
  hireDate: string
  probationEndDate: string | null
  endDate: string | null
  separationReason: SeparationReason | null
  separationNote: string | null
  confirmationDate: string | null
  workLocation: NamedRef | null
  costCentre: NamedRef | null
  isCurrent: boolean
  /** Newest first */
  assignments: Assignment[]
}

export type EmployeeContact = {
  uniqueId: string
  name: string
  relationship: Relationship
  phone: string | null
  email: string | null
  address: string | null
  isEmergencyContact: boolean
  isNextOfKin: boolean
}

export type EmployeeRecord = {
  employee: Employee
  employments: Employment[]
  contacts: EmployeeContact[]
}

export type DuplicateReason =
  | "SAME_NIDA_NUMBER"
  | "SAME_TIN"
  | "SAME_PASSPORT"
  | "SAME_PENSION_NUMBER"
  | "SAME_NAME_AND_BIRTH_DATE"

export type DuplicateMatch = {
  employee: EmployeeRef
  status: EmployeeStatus
  reasons: DuplicateReason[]
}

export type EmployeeFilter = {
  search?: string
  status?: EmployeeStatus
  orgUnitUniqueId?: string
  includeSubunits?: boolean
  positionUniqueId?: string
  employmentType?: EmploymentType
  workStatus?: WorkStatus
  workLocationUniqueId?: string
}

export type EmployeeOptions = {
  units: NamedRef[]
  positions: NamedRef[]
  workLocations: NamedRef[]
  costCentres: NamedRef[]
}

export async function fetchEmployees(
  filter: EmployeeFilter,
  pagination: { page: number; limit: number },
  sort: EmployeeSort = "NAME"
): Promise<Paginated<EmployeeSummary>> {
  const data = await gql<{ getEmployees: Paginated<EmployeeSummary> }>(
    GET_EMPLOYEES,
    { filter, pagination, sort }
  )
  return data.getEmployees
}

export async function fetchEmployee(uniqueId: string): Promise<EmployeeRecord> {
  const data = await gql<{
    getEmployee: Employee
    getEmployments: Employment[]
    getEmployeeContacts: EmployeeContact[]
  }>(GET_EMPLOYEE, { uniqueId })
  return {
    employee: data.getEmployee,
    employments: data.getEmployments,
    contacts: data.getEmployeeContacts,
  }
}

export async function fetchEmployeeOptions(): Promise<EmployeeOptions> {
  const data = await gql<{
    getOrgUnitOptions: NamedRef[]
    getPositionOptions: NamedRef[]
    getWorkLocationOptions: NamedRef[]
    getCostCentreOptions: NamedRef[]
  }>(GET_EMPLOYEE_OPTIONS)
  return {
    units: data.getOrgUnitOptions,
    positions: data.getPositionOptions,
    workLocations: data.getWorkLocationOptions,
    costCentres: data.getCostCentreOptions,
  }
}

export type DuplicateCheckInput = {
  firstName: string
  middleName?: string | null
  lastName: string
  dateOfBirth: string
  nationality?: string
  nidaNumber?: string | null
  passportNumber?: string | null
  tin?: string | null
  pensionScheme?: PensionScheme | null
  pensionNumber?: string | null
  excludeUniqueId?: string
}

export async function findDuplicates(
  input: DuplicateCheckInput
): Promise<DuplicateMatch[]> {
  const data = await gql<{ findEmployeeDuplicates: DuplicateMatch[] }>(
    FIND_EMPLOYEE_DUPLICATES,
    { input }
  )
  return data.findEmployeeDuplicates
}

// Mutations. Each returns the server's translated success message.

type Result = { message: string; data?: { uniqueId: string } }

async function run(
  document: string,
  key: string,
  variables: Record<string, unknown>
): Promise<Result> {
  const data = await gql<Record<string, Result>>(document, variables)
  return data[key]
}

const message = async (result: Promise<Result>) => (await result).message

export type ProfileInput = {
  employeeNumber?: string | null
  firstName: string
  middleName?: string | null
  lastName: string
  preferredName?: string | null
  dateOfBirth: string
  gender?: Gender | null
  maritalStatus?: MaritalStatus | null
  nationality?: string
  nidaNumber?: string | null
  passportNumber?: string | null
  tin?: string | null
  pensionScheme?: PensionScheme | null
  pensionNumber?: string | null
  heslbIndexNumber?: string | null
  phone?: string | null
  personalEmail?: string | null
  workEmail?: string | null
  residentialAddress?: string | null
  postalAddress?: string | null
  bankName?: string | null
  bankBranch?: string | null
  bankAccountName?: string | null
  bankAccountNumber?: string | null
  heslbBeneficiary?: boolean
}

export type HireInput = {
  employmentType: EmploymentType
  hireDate: string
  probationEndDate?: string | null
  positionUniqueId: string
  workLocationUniqueId?: string | null
  costCentreUniqueId?: string | null
  appointmentAuthority?: string | null
}

/** Resolves with the message and the new employee's uniqueId. */
export async function createEmployee(
  input: ProfileInput & {
    employment: HireInput
    ignorePossibleDuplicates?: boolean
  }
): Promise<{ message: string; uniqueId: string }> {
  const result = await run(CREATE_EMPLOYEE, "createEmployee", { input })
  return { message: result.message, uniqueId: result.data!.uniqueId }
}

export const updateEmployee = (
  input: Partial<ProfileInput> & {
    uniqueId: string
    ignorePossibleDuplicates?: boolean
  }
) => message(run(UPDATE_EMPLOYEE, "updateEmployee", { input }))

export const deleteEmployee = (uniqueId: string) =>
  message(run(DELETE_EMPLOYEE, "deleteEmployee", { uniqueId }))

export type MovementInput = {
  employeeUniqueId: string
  positionUniqueId: string
  reason: (typeof MOVEMENT_REASONS)[number]
  effectiveFrom: string
  effectiveTo?: string | null
  note?: string | null
  appointmentAuthority?: string | null
}

export const recordMovement = (input: MovementInput) =>
  message(run(RECORD_MOVEMENT, "recordMovement", { input }))

export const endActingAssignment = (uniqueId: string, effectiveTo: string) =>
  message(
    run(END_ACTING_ASSIGNMENT, "endActingAssignment", {
      uniqueId,
      effectiveTo,
    })
  )

export const cancelAssignment = (uniqueId: string) =>
  message(run(CANCEL_ASSIGNMENT, "cancelAssignment", { uniqueId }))

export type SeparationInput = {
  employeeUniqueId: string
  endDate: string
  reason: SeparationReason
  note?: string | null
}

export const separateEmployee = (input: SeparationInput) =>
  message(run(SEPARATE_EMPLOYEE, "separateEmployee", { input }))

export const cancelSeparation = (employeeUniqueId: string) =>
  message(run(CANCEL_SEPARATION, "cancelSeparation", { employeeUniqueId }))

export const rehireEmployee = (
  employeeUniqueId: string,
  employment: HireInput
) =>
  message(
    run(REHIRE_EMPLOYEE, "rehireEmployee", {
      input: { employeeUniqueId, employment },
    })
  )

export const updateEmployment = (input: {
  uniqueId: string
  employmentType?: EmploymentType
  probationEndDate?: string | null
  confirmationDate?: string | null
  workLocationUniqueId?: string | null
  costCentreUniqueId?: string | null
}) => message(run(UPDATE_EMPLOYMENT, "updateEmployment", { input }))

export type ContactInput = {
  name: string
  relationship: Relationship
  phone?: string | null
  email?: string | null
  address?: string | null
  isEmergencyContact: boolean
  isNextOfKin: boolean
}

export const createEmployeeContact = (
  employeeUniqueId: string,
  input: ContactInput
) =>
  message(
    run(CREATE_EMPLOYEE_CONTACT, "createEmployeeContact", {
      input: { ...input, employeeUniqueId },
    })
  )

export const updateEmployeeContact = (
  input: Partial<ContactInput> & { uniqueId: string }
) => message(run(UPDATE_EMPLOYEE_CONTACT, "updateEmployeeContact", { input }))

export const deleteEmployeeContact = (uniqueId: string) =>
  message(run(DELETE_EMPLOYEE_CONTACT, "deleteEmployeeContact", { uniqueId }))
