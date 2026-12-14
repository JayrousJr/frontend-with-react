import { useTranslation } from "react-i18next"

import type { LeavePolicy } from "@/services/leave"
import { days } from "./utils"

/** "28 days a year", "84 days each time", "No limit". */
export function useEntitlementText() {
  const { t } = useTranslation()
  return (p: LeavePolicy | undefined) => {
    if (!p) return "—"
    if (p.entitlementDays === null) return t("leave.types.no_limit")
    if (p.cycle === "PER_REQUEST")
      return t("leave.types.per_request", { days: days(p.entitlementDays) })
    return t("leave.types.per_cycle", {
      days: days(p.entitlementDays),
      months: p.cycleMonths,
    })
  }
}
