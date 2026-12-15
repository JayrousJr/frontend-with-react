import { ROUTES } from "@/routes/routeConstants"

/** The current month as YYYY-MM, in local time. */
export function thisMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
}

/** First and last day of a YYYY-MM month. */
export function monthRange(month: string): [string, string] {
  const [y, m] = month.split("-").map(Number)
  const last = new Date(y, m, 0).getDate()
  return [`${month}-01`, `${month}-${String(last).padStart(2, "0")}`]
}

export const employeeAttendancePath = (uniqueId: string, month?: string) =>
  ROUTES.ATTENDANCE_EMPLOYEE.replace(":uniqueId", uniqueId) +
  (month ? `?month=${month}` : "")

/** "HH:MM" with "+1" when it falls on the next day. */
export function clockText(time: string | null, nextDay = false): string {
  if (!time) return "—"
  return nextDay ? `${time} +1` : time
}
