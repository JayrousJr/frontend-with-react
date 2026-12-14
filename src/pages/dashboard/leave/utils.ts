import { ROUTES } from "@/routes/routeConstants"

export const leavePath = (uniqueId: string) =>
  ROUTES.LEAVE_DETAILS.replace(":uniqueId", uniqueId)

export const leaveTypePath = (uniqueId: string) =>
  ROUTES.LEAVE_TYPE.replace(":uniqueId", uniqueId)

/** "5", "2.5" or "−3" days, without trailing zeros. */
export function days(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—"
  const n = Number(value)
  if (Number.isNaN(n)) return String(value)
  return String(Math.round(n * 100) / 100)
}
