/**
 * Bulk imports from Excel. The server builds each template with dropdowns
 * of the organisation's own data, and checks a filled file row by row
 * before anything is saved.
 */
import { api, gql } from "./api"
import { blobError } from "./documents"

export const IMPORT_KINDS = [
  "EMPLOYEES",
  "LEAVE_BALANCES",
  "SALARY_RECORDS",
  "PAY_ITEMS",
  "ATTENDANCE",
] as const
export type ImportKind = (typeof IMPORT_KINDS)[number]

/** URL segment per kind, the same as the server's template paths. */
export const IMPORT_SLUGS: Record<ImportKind, string> = {
  EMPLOYEES: "employees",
  LEAVE_BALANCES: "leave-balances",
  SALARY_RECORDS: "salary-records",
  PAY_ITEMS: "pay-items",
  ATTENDANCE: "attendance",
}

export type ImportColumn = {
  key: string
  label: string
  required: boolean
  hint: string
  hasList: boolean
}

export type ImportKindInfo = {
  kind: ImportKind
  title: string
  description: string
  templatePath: string
  maxRows: number
  columns: ImportColumn[]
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
    reference: string | null
    errors: { column: string; columnLabel: string; message: string }[]
  }[]
}

export async function fetchImportKinds(): Promise<ImportKindInfo[]> {
  const data = await gql<{ getImportKinds: ImportKindInfo[] }>(
    `query GetImportKinds {
      getImportKinds {
        kind title description templatePath maxRows
        columns { key label required hint hasList }
      }
    }`
  )
  return data.getImportKinds
}

export async function runImport(
  kind: ImportKind,
  file: string,
  dryRun: boolean,
  ignorePossibleDuplicates: boolean
): Promise<ImportResult> {
  const data = await gql<{ runImport: ImportResult }>(
    `mutation RunImport($kind: ImportKind!, $file: String!, $dryRun: Boolean!, $ignore: Boolean!) {
      runImport(kind: $kind, file: $file, dryRun: $dryRun, ignorePossibleDuplicates: $ignore) {
        message saved dryRun totalRows errorRows
        rows { line name reference errors { column columnLabel message } }
      }
    }`,
    { kind, file, dryRun, ignore: ignorePossibleDuplicates }
  )
  return data.runImport
}

/** Saves the template under the server's file name, in the user's language. */
export async function downloadTemplate(path: string) {
  const response = await api
    .get<Blob>(path, { responseType: "blob" })
    .catch(async (error) => Promise.reject(await blobError(error)))
  const disposition = String(response.headers["content-disposition"] ?? "")
  const filename =
    /filename="([^"]+)"/.exec(disposition)?.[1] ?? "import-template.xlsx"
  const url = URL.createObjectURL(response.data)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** The file's bytes as base64, the way the import mutation takes them. */
export function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ""
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}
