import { ROUTES } from "@/routes/routeConstants"

export const exitPath = (uniqueId: string) =>
  ROUTES.EXIT_DETAILS.replace(":uniqueId", uniqueId)

export const exitEditPath = (uniqueId: string) =>
  ROUTES.EXIT_EDIT.replace(":uniqueId", uniqueId)

export const exitCertificatePath = (uniqueId: string) =>
  ROUTES.EXIT_CERTIFICATE.replace(":uniqueId", uniqueId)

/** The form for a new exit; `reason` and `date` prefill it. */
export function newExitPath(
  employeeUniqueId: string,
  prefill?: { reason?: string; date?: string }
) {
  const params = new URLSearchParams({ employee: employeeUniqueId })
  if (prefill?.reason) params.set("reason", prefill.reason)
  if (prefill?.date) params.set("date", prefill.date)
  return `${ROUTES.EXIT_NEW}?${params}`
}
