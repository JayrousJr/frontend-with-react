import { useTranslation } from "react-i18next"

import type { ShiftIssue } from "@/services/shifts"
import { hours } from "./utils"

/** "Only 8 hours' rest before this shift" and the like. */
export function useIssueText() {
  const { t } = useTranslation()
  return (issue: ShiftIssue) => {
    const minutes = issue.minutes ?? 0
    switch (issue.code) {
      case "SHORT_REST":
        return minutes < 0
          ? t("shifts.issues.OVERLAP")
          : t("shifts.issues.SHORT_REST", { hours: hours(minutes) })
      case "WEEKLY_HOURS":
        return t("shifts.issues.WEEKLY_HOURS", { hours: hours(minutes) })
      case "NO_DAY_OFF":
        return t("shifts.issues.NO_DAY_OFF", { days: issue.days ?? 0 })
      case "ON_LEAVE":
        return t("shifts.issues.ON_LEAVE", { type: issue.leaveType ?? "" })
      default:
        return t("shifts.issues.NOT_EMPLOYED")
    }
  }
}
