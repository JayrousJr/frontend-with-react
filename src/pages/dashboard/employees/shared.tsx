import { useTranslation } from "react-i18next"
import { Badge } from "@/components/ui/badge"
import type { EmployeeStatus } from "@/services/employees"

export function EmployeeStatusBadge({ status }: { status: EmployeeStatus }) {
  const { t } = useTranslation()
  const variant =
    status === "ACTIVE"
      ? "default"
      : status === "PENDING"
        ? "secondary"
        : "outline"
  return <Badge variant={variant}>{t(`employees.status.${status}`)}</Badge>
}
