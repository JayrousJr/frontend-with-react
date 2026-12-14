import { ROUTES } from "@/routes/routeConstants"

export const contractPath = (uniqueId: string) =>
  ROUTES.CONTRACT_DETAILS.replace(":uniqueId", uniqueId)

export const contractEditPath = (uniqueId: string) =>
  ROUTES.CONTRACT_EDIT.replace(":uniqueId", uniqueId)

/** The form for a new contract, or a renewal of `from`. */
export function newContractPath(employeeUniqueId: string, from?: string) {
  const params = new URLSearchParams({ employee: employeeUniqueId })
  if (from) params.set("from", from)
  return `${ROUTES.CONTRACT_NEW}?${params}`
}
