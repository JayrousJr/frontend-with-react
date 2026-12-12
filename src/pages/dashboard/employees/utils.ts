import { useTranslation } from "react-i18next"
import { ROUTES } from "@/routes/routeConstants"

export const employeePath = (uniqueId: string) =>
  ROUTES.EMPLOYEE_DETAILS.replace(":uniqueId", uniqueId)

/** Options for a combobox over enum values, labelled from employees.values. */
export function useValueOptions() {
  const { t } = useTranslation()
  return (values: readonly string[]) =>
    values.map((value) => ({ value, label: t(`employees.values.${value}`) }))
}

/** 20 NIDA digits as 19900101-12345-00001-12; anything else as it is. */
export function formatNida(value: string | null): string | null {
  if (!value || !/^\d{20}$/.test(value)) return value
  return `${value.slice(0, 8)}-${value.slice(8, 13)}-${value.slice(13, 18)}-${value.slice(18)}`
}

/** Nine TIN digits as 123-456-789; anything else as it is. */
export function formatTin(value: string | null): string | null {
  if (!value || !/^\d{9}$/.test(value)) return value
  return `${value.slice(0, 3)}-${value.slice(3, 6)}-${value.slice(6)}`
}
