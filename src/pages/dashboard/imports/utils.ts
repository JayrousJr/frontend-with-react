import { ROUTES } from "@/routes/routeConstants"
import { IMPORT_SLUGS, type ImportKind } from "@/services/imports"

export const importPath = (kind: ImportKind) =>
  ROUTES.IMPORT.replace(":kind", IMPORT_SLUGS[kind])

/** Where the imported records can be seen afterwards. */
export const AFTER_IMPORT: Partial<Record<ImportKind, string>> = {
  EMPLOYEES: ROUTES.EMPLOYEES,
  LEAVE_BALANCES: ROUTES.LEAVE_BALANCES,
  ATTENDANCE: ROUTES.ATTENDANCE,
}
