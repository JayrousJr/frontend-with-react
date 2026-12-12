import { api, gql } from "./api"
import type { EmployeeRef } from "./employees"
import type { NamedRef, Paginated } from "./organisation"

/**
 * Reference lists (work locations, cadres, holidays, document types) and the
 * records kept against an employee (work status, documents, qualifications,
 * licences), change approval, bulk import and the due lists. Mirrors
 * backend/src/organisation and backend/src/employees.
 */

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

// Work locations

export type WorkLocation = {
  uniqueId: string
  code: string
  name: string
  region: string | null
  address: string | null
  isActive: boolean
  usageCount: number
}

export type WorkLocationInput = {
  code: string
  name: string
  region?: string | null
  address?: string | null
}

export type ActiveFilter = { search?: string; isActive?: boolean }

export async function fetchWorkLocations(
  filter: ActiveFilter,
  pagination: PaginationInput
): Promise<Paginated<WorkLocation>> {
  const data = await gql<{ getWorkLocations: Paginated<WorkLocation> }>(
    `query GetWorkLocations($filter: WorkLocationFilterInput, $pagination: PaginationInput) {
      getWorkLocations(filter: $filter, pagination: $pagination) {
        data { uniqueId code name region address isActive usageCount }
        ${PAGE_FIELDS}
      }
    }`,
    { filter, pagination }
  )
  return data.getWorkLocations
}

export const createWorkLocation = (input: WorkLocationInput) =>
  run(
    `mutation CreateWorkLocation($input: CreateWorkLocationInput!) {
      createWorkLocation(input: $input) { message }
    }`,
    "createWorkLocation",
    { input }
  )

export const updateWorkLocation = (
  input: Partial<WorkLocationInput> & { uniqueId: string; isActive?: boolean }
) =>
  run(
    `mutation UpdateWorkLocation($input: UpdateWorkLocationInput!) {
      updateWorkLocation(input: $input) { message }
    }`,
    "updateWorkLocation",
    { input }
  )

export const deleteWorkLocation = (uniqueId: string) =>
  run(
    `mutation DeleteWorkLocation($uniqueId: String!) {
      deleteWorkLocation(uniqueId: $uniqueId) { message }
    }`,
    "deleteWorkLocation",
    { uniqueId }
  )

// Cadres

export type Cadre = {
  uniqueId: string
  code: string
  name: string
  schemeOfService: string | null
  entryRequirements: string | null
  promotionAfterYears: number | null
  isActive: boolean
  usageCount: number
}

export type CadreInput = {
  code: string
  name: string
  schemeOfService?: string | null
  entryRequirements?: string | null
  promotionAfterYears?: number | null
}

export async function fetchCadres(
  filter: ActiveFilter,
  pagination: PaginationInput
): Promise<Paginated<Cadre>> {
  const data = await gql<{ getCadres: Paginated<Cadre> }>(
    `query GetCadres($filter: CadreFilterInput, $pagination: PaginationInput) {
      getCadres(filter: $filter, pagination: $pagination) {
        data {
          uniqueId code name schemeOfService entryRequirements
          promotionAfterYears isActive usageCount
        }
        ${PAGE_FIELDS}
      }
    }`,
    { filter, pagination }
  )
  return data.getCadres
}

export const createCadre = (input: CadreInput) =>
  run(
    `mutation CreateCadre($input: CreateCadreInput!) {
      createCadre(input: $input) { message }
    }`,
    "createCadre",
    { input }
  )

export const updateCadre = (
  input: Partial<CadreInput> & { uniqueId: string; isActive?: boolean }
) =>
  run(
    `mutation UpdateCadre($input: UpdateCadreInput!) {
      updateCadre(input: $input) { message }
    }`,
    "updateCadre",
    { input }
  )

export const deleteCadre = (uniqueId: string) =>
  run(
    `mutation DeleteCadre($uniqueId: String!) {
      deleteCadre(uniqueId: $uniqueId) { message }
    }`,
    "deleteCadre",
    { uniqueId }
  )

// Calendar

export type PublicHoliday = { uniqueId: string; date: string; name: string }

export async function fetchPublicHolidays(
  year: number
): Promise<PublicHoliday[]> {
  const data = await gql<{ getPublicHolidays: PublicHoliday[] }>(
    `query GetPublicHolidays($year: Int!) {
      getPublicHolidays(year: $year) { uniqueId date name }
    }`,
    { year }
  )
  return data.getPublicHolidays
}

export type WorkingDays = {
  from: string
  to: string
  workingDays: number
  holidays: PublicHoliday[]
}

export async function countWorkingDays(
  from: string,
  to: string
): Promise<WorkingDays> {
  const data = await gql<{ countWorkingDays: WorkingDays }>(
    `query CountWorkingDays($from: Date!, $to: Date!) {
      countWorkingDays(from: $from, to: $to) {
        from to workingDays holidays { uniqueId date name }
      }
    }`,
    { from, to }
  )
  return data.countWorkingDays
}

export const createPublicHoliday = (input: { date: string; name: string }) =>
  run(
    `mutation CreatePublicHoliday($input: CreatePublicHolidayInput!) {
      createPublicHoliday(input: $input) { message }
    }`,
    "createPublicHoliday",
    { input }
  )

export const updatePublicHoliday = (input: {
  uniqueId: string
  date?: string
  name?: string
}) =>
  run(
    `mutation UpdatePublicHoliday($input: UpdatePublicHolidayInput!) {
      updatePublicHoliday(input: $input) { message }
    }`,
    "updatePublicHoliday",
    { input }
  )

export const deletePublicHoliday = (uniqueId: string) =>
  run(
    `mutation DeletePublicHoliday($uniqueId: String!) {
      deletePublicHoliday(uniqueId: $uniqueId) { message }
    }`,
    "deletePublicHoliday",
    { uniqueId }
  )

export const addStandardHolidays = (year: number) =>
  run(
    `mutation AddStandardHolidays($year: Int!) {
      addStandardHolidays(year: $year) { message }
    }`,
    "addStandardHolidays",
    { year }
  )

// Document types

export type DocumentType = {
  uniqueId: string
  code: string
  name: string
  description: string | null
  isConfidential: boolean
  hasExpiry: boolean
  isActive: boolean
  usageCount: number
}

export type DocumentTypeInput = {
  code: string
  name: string
  description?: string | null
  isConfidential: boolean
  hasExpiry: boolean
}

export async function fetchDocumentTypes(
  includeInactive = false
): Promise<DocumentType[]> {
  const data = await gql<{ getDocumentTypes: DocumentType[] }>(
    `query GetDocumentTypes($includeInactive: Boolean!) {
      getDocumentTypes(includeInactive: $includeInactive) {
        uniqueId code name description isConfidential hasExpiry isActive usageCount
      }
    }`,
    { includeInactive }
  )
  return data.getDocumentTypes
}

export const createDocumentType = (input: DocumentTypeInput) =>
  run(
    `mutation CreateDocumentType($input: CreateDocumentTypeInput!) {
      createDocumentType(input: $input) { message }
    }`,
    "createDocumentType",
    { input }
  )

export const updateDocumentType = (
  input: Partial<DocumentTypeInput> & { uniqueId: string; isActive?: boolean }
) =>
  run(
    `mutation UpdateDocumentType($input: UpdateDocumentTypeInput!) {
      updateDocumentType(input: $input) { message }
    }`,
    "updateDocumentType",
    { input }
  )

export const deleteDocumentType = (uniqueId: string) =>
  run(
    `mutation DeleteDocumentType($uniqueId: String!) {
      deleteDocumentType(uniqueId: $uniqueId) { message }
    }`,
    "deleteDocumentType",
    { uniqueId }
  )

// Employee records

export type ExpiryStatus = "NO_EXPIRY" | "VALID" | "EXPIRING" | "EXPIRED"

export const QUALIFICATION_LEVELS = [
  "PRIMARY",
  "CSEE",
  "ACSEE",
  "CERTIFICATE",
  "DIPLOMA",
  "ADVANCED_DIPLOMA",
  "BACHELOR",
  "POSTGRADUATE_DIPLOMA",
  "MASTERS",
  "DOCTORATE",
  "PROFESSIONAL",
  "OTHER",
] as const
export type QualificationLevel = (typeof QUALIFICATION_LEVELS)[number]

export type DocumentRef = { uniqueId: string; title: string }

export type EmployeeDocument = {
  uniqueId: string
  documentType: NamedRef
  title: string
  issuedOn: string | null
  expiresOn: string | null
  note: string | null
  isConfidential: boolean
  expiryStatus: ExpiryStatus
  filename: string
  mimeType: string
  size: number
  uploadedBy: string | null
  createdAt: string
}

export type Qualification = {
  uniqueId: string
  level: QualificationLevel
  title: string
  fieldOfStudy: string | null
  institution: string
  country: string
  awardYear: number | null
  grade: string | null
  document: DocumentRef | null
  isVerified: boolean
  verifiedAt: string | null
  verifiedBy: string | null
}

export type Licence = {
  uniqueId: string
  name: string
  issuingBody: string
  licenceNumber: string | null
  issuedOn: string | null
  expiresOn: string | null
  expiryStatus: ExpiryStatus
  document: DocumentRef | null
}

export type WorkStatusPeriod = {
  uniqueId: string
  status: string
  startDate: string
  endDate: string | null
  note: string | null
  isCurrent: boolean
}

export type EmployeeRecords = {
  documents: EmployeeDocument[]
  qualifications: Qualification[]
  licences: Licence[]
  workStatuses: WorkStatusPeriod[]
}

/** Everything the documents, qualifications, licences and status tabs show. */
export async function fetchEmployeeRecords(
  employeeUniqueId: string
): Promise<EmployeeRecords> {
  const data = await gql<{
    getEmployeeDocuments: EmployeeDocument[]
    getEmployeeQualifications: Qualification[]
    getEmployeeLicences: Licence[]
    getEmployeeWorkStatuses: WorkStatusPeriod[]
  }>(
    `query GetEmployeeRecords($id: String!) {
      getEmployeeDocuments(employeeUniqueId: $id) {
        uniqueId documentType { uniqueId code name } title issuedOn expiresOn note
        isConfidential expiryStatus filename mimeType size uploadedBy createdAt
      }
      getEmployeeQualifications(employeeUniqueId: $id) {
        uniqueId level title fieldOfStudy institution country awardYear grade
        document { uniqueId title } isVerified verifiedAt verifiedBy
      }
      getEmployeeLicences(employeeUniqueId: $id) {
        uniqueId name issuingBody licenceNumber issuedOn expiresOn expiryStatus
        document { uniqueId title }
      }
      getEmployeeWorkStatuses(employeeUniqueId: $id) {
        uniqueId status startDate endDate note isCurrent
      }
    }`,
    { id: employeeUniqueId }
  )
  return {
    documents: data.getEmployeeDocuments,
    qualifications: data.getEmployeeQualifications,
    licences: data.getEmployeeLicences,
    workStatuses: data.getEmployeeWorkStatuses,
  }
}

export type DocumentUpload = {
  file: File
  documentTypeUniqueId: string
  title: string
  issuedOn?: string | null
  expiresOn?: string | null
  note?: string | null
}

/** Uploads over REST (multipart); resolves with the success message. */
export async function uploadEmployeeDocument(
  employeeUniqueId: string,
  upload: DocumentUpload
): Promise<string> {
  const form = new FormData()
  form.append("documentTypeUniqueId", upload.documentTypeUniqueId)
  form.append("title", upload.title)
  if (upload.issuedOn) form.append("issuedOn", upload.issuedOn)
  if (upload.expiresOn) form.append("expiresOn", upload.expiresOn)
  if (upload.note) form.append("note", upload.note)
  form.append("file", upload.file)
  const { data } = await api.post<{ message: string }>(
    `/employees/${encodeURIComponent(employeeUniqueId)}/documents`,
    form
  )
  return data.message
}

/**
 * Fetches a document with the access token and opens it in a new tab (or
 * saves it, for types the browser cannot show). A plain link would not carry
 * the token.
 */
export async function openEmployeeDocument(doc: EmployeeDocument) {
  const { data } = await api.get<Blob>(
    `/employees/documents/${encodeURIComponent(doc.uniqueId)}/file`,
    { responseType: "blob" }
  )
  const url = URL.createObjectURL(data)
  const link = document.createElement("a")
  link.href = url
  if (doc.mimeType === "application/pdf" || doc.mimeType.startsWith("image/")) {
    link.target = "_blank"
    link.rel = "noopener"
  } else {
    link.download = doc.filename
  }
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export const updateEmployeeDocument = (input: {
  uniqueId: string
  documentTypeUniqueId?: string
  title?: string
  issuedOn?: string | null
  expiresOn?: string | null
  note?: string | null
}) =>
  run(
    `mutation UpdateEmployeeDocument($input: UpdateEmployeeDocumentInput!) {
      updateEmployeeDocument(input: $input) { message }
    }`,
    "updateEmployeeDocument",
    { input }
  )

export const deleteEmployeeDocument = (uniqueId: string) =>
  run(
    `mutation DeleteEmployeeDocument($uniqueId: String!) {
      deleteEmployeeDocument(uniqueId: $uniqueId) { message }
    }`,
    "deleteEmployeeDocument",
    { uniqueId }
  )

export type QualificationInput = {
  level: QualificationLevel
  title: string
  fieldOfStudy?: string | null
  institution: string
  country?: string | null
  awardYear?: number | null
  grade?: string | null
  documentUniqueId?: string | null
}

export const createQualification = (
  employeeUniqueId: string,
  input: QualificationInput
) =>
  run(
    `mutation CreateQualification($input: CreateQualificationInput!) {
      createQualification(input: $input) { message }
    }`,
    "createQualification",
    { input: { ...input, employeeUniqueId } }
  )

export const updateQualification = (
  input: Partial<QualificationInput> & { uniqueId: string }
) =>
  run(
    `mutation UpdateQualification($input: UpdateQualificationInput!) {
      updateQualification(input: $input) { message }
    }`,
    "updateQualification",
    { input }
  )

export const setQualificationVerified = (uniqueId: string, verified: boolean) =>
  run(
    `mutation SetQualificationVerified($uniqueId: String!, $verified: Boolean!) {
      setQualificationVerified(uniqueId: $uniqueId, verified: $verified) { message }
    }`,
    "setQualificationVerified",
    { uniqueId, verified }
  )

export const deleteQualification = (uniqueId: string) =>
  run(
    `mutation DeleteQualification($uniqueId: String!) {
      deleteQualification(uniqueId: $uniqueId) { message }
    }`,
    "deleteQualification",
    { uniqueId }
  )

export type LicenceInput = {
  name: string
  issuingBody: string
  licenceNumber?: string | null
  issuedOn?: string | null
  expiresOn?: string | null
  documentUniqueId?: string | null
}

export const createLicence = (employeeUniqueId: string, input: LicenceInput) =>
  run(
    `mutation CreateLicence($input: CreateLicenceInput!) {
      createLicence(input: $input) { message }
    }`,
    "createLicence",
    { input: { ...input, employeeUniqueId } }
  )

export const updateLicence = (
  input: Partial<LicenceInput> & { uniqueId: string }
) =>
  run(
    `mutation UpdateLicence($input: UpdateLicenceInput!) {
      updateLicence(input: $input) { message }
    }`,
    "updateLicence",
    { input }
  )

export const deleteLicence = (uniqueId: string) =>
  run(
    `mutation DeleteLicence($uniqueId: String!) {
      deleteLicence(uniqueId: $uniqueId) { message }
    }`,
    "deleteLicence",
    { uniqueId }
  )

export type WorkStatusInput = {
  status: string
  startDate: string
  endDate?: string | null
  note?: string | null
}

export const recordWorkStatus = (
  employeeUniqueId: string,
  input: WorkStatusInput
) =>
  run(
    `mutation RecordWorkStatus($input: RecordWorkStatusInput!) {
      recordWorkStatus(input: $input) { message }
    }`,
    "recordWorkStatus",
    { input: { ...input, employeeUniqueId } }
  )

export const updateWorkStatus = (
  input: Partial<WorkStatusInput> & { uniqueId: string }
) =>
  run(
    `mutation UpdateWorkStatus($input: UpdateWorkStatusInput!) {
      updateWorkStatus(input: $input) { message }
    }`,
    "updateWorkStatus",
    { input }
  )

export const deleteWorkStatus = (uniqueId: string) =>
  run(
    `mutation DeleteWorkStatus($uniqueId: String!) {
      deleteWorkStatus(uniqueId: $uniqueId) { message }
    }`,
    "deleteWorkStatus",
    { uniqueId }
  )

// Change approval

export type ChangeRequestStatus =
  "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED"

export type ChangeRequest = {
  uniqueId: string
  employee: EmployeeRef
  status: ChangeRequestStatus
  changes: { field: string; current: string | null; requested: string | null }[]
  requestedBy: string
  requestedAt: string
  decidedBy: string | null
  decidedAt: string | null
  decisionNote: string | null
  canDecide: boolean
  canCancel: boolean
}

export async function fetchChangeRequests(
  filter: { status?: ChangeRequestStatus; employeeUniqueId?: string },
  pagination: PaginationInput
): Promise<Paginated<ChangeRequest>> {
  const data = await gql<{
    getEmployeeChangeRequests: Paginated<ChangeRequest>
  }>(
    `query GetEmployeeChangeRequests($filter: ChangeRequestFilterInput, $pagination: PaginationInput) {
      getEmployeeChangeRequests(filter: $filter, pagination: $pagination) {
        data {
          uniqueId employee { uniqueId employeeNumber fullName } status
          changes { field current requested } requestedBy requestedAt
          decidedBy decidedAt decisionNote canDecide canCancel
        }
        ${PAGE_FIELDS}
      }
    }`,
    { filter, pagination }
  )
  return data.getEmployeeChangeRequests
}

export const approveChange = (uniqueId: string, note?: string | null) =>
  run(
    `mutation ApproveEmployeeChange($uniqueId: String!, $note: String) {
      approveEmployeeChange(uniqueId: $uniqueId, note: $note) { message }
    }`,
    "approveEmployeeChange",
    { uniqueId, note }
  )

export const rejectChange = (uniqueId: string, note?: string | null) =>
  run(
    `mutation RejectEmployeeChange($uniqueId: String!, $note: String) {
      rejectEmployeeChange(uniqueId: $uniqueId, note: $note) { message }
    }`,
    "rejectEmployeeChange",
    { uniqueId, note }
  )

export const cancelChange = (uniqueId: string) =>
  run(
    `mutation CancelEmployeeChange($uniqueId: String!) {
      cancelEmployeeChange(uniqueId: $uniqueId) { message }
    }`,
    "cancelEmployeeChange",
    { uniqueId }
  )

// Bulk import

export type ImportColumns = {
  columns: string[]
  requiredCount: number
  maxRows: number
}

export async function fetchImportColumns(): Promise<ImportColumns> {
  const data = await gql<{ getEmployeeImportColumns: ImportColumns }>(
    `query GetEmployeeImportColumns {
      getEmployeeImportColumns { columns requiredCount maxRows }
    }`
  )
  return data.getEmployeeImportColumns
}

export type ImportResult = {
  message: string
  saved: boolean
  dryRun: boolean
  totalRows: number
  errorRows: number
  rows: {
    line: number
    name: string
    employeeNumber: string | null
    errors: { column: string; message: string }[]
  }[]
}

export async function importEmployees(
  csv: string,
  dryRun: boolean,
  ignorePossibleDuplicates: boolean
): Promise<ImportResult> {
  const data = await gql<{ importEmployees: ImportResult }>(
    `mutation ImportEmployees($csv: String!, $dryRun: Boolean!, $ignore: Boolean!) {
      importEmployees(csv: $csv, dryRun: $dryRun, ignorePossibleDuplicates: $ignore) {
        message saved dryRun totalRows errorRows
        rows { line name employeeNumber errors { column message } }
      }
    }`,
    { csv, dryRun, ignore: ignorePossibleDuplicates }
  )
  return data.importEmployees
}

// Due lists

export type DueEmployee = {
  employee: EmployeeRef
  position: NamedRef | null
  orgUnit: NamedRef | null
  dueDate: string
  daysLeft: number
  cadre: NamedRef | null
  yearsInPosition: number | null
}

export type DueLicence = {
  uniqueId: string
  employeeUniqueId: string
  employeeNumber: string
  employeeName: string
  name: string
  issuingBody: string
  licenceNumber: string | null
  expiresOn: string
  expiryStatus: ExpiryStatus
}

export type DueLists = {
  probations: DueEmployee[]
  retirements: DueEmployee[]
  promotions: DueEmployee[]
  licences: DueLicence[]
}

const DUE_FIELDS = `
  employee { uniqueId employeeNumber fullName }
  position { uniqueId code name }
  orgUnit { uniqueId code name }
  dueDate daysLeft cadre { uniqueId code name } yearsInPosition
`

export async function fetchDueLists(): Promise<DueLists> {
  const data = await gql<{
    getProbationsDue: DueEmployee[]
    getRetirementsDue: DueEmployee[]
    getPromotionsDue: DueEmployee[]
    getLicencesDue: DueLicence[]
  }>(
    `query GetDueLists {
      getProbationsDue { ${DUE_FIELDS} }
      getRetirementsDue { ${DUE_FIELDS} }
      getPromotionsDue { ${DUE_FIELDS} }
      getLicencesDue {
        uniqueId employeeUniqueId employeeNumber employeeName name issuingBody
        licenceNumber expiresOn expiryStatus
      }
    }`
  )
  return {
    probations: data.getProbationsDue,
    retirements: data.getRetirementsDue,
    promotions: data.getPromotionsDue,
    licences: data.getLicencesDue,
  }
}
