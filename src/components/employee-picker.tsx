import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { ComboboxSelect } from "@/components/ui/combobox-select"
import { fetchEmployees } from "@/services/employees"

type Option = { value: string; label: string }

/**
 * Finds employees on the server as the user types. Starts with the first
 * page of active employees by name.
 */
export function EmployeePicker({
  id = "employee-picker",
  value,
  onChange,
  invalid,
  exclude,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  invalid?: boolean
  /** Employees to leave out of the list */
  exclude?: string[]
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState("")
  const [options, setOptions] = useState<Option[]>([])
  const [chosen, setChosen] = useState<Option | null>(null)

  useEffect(() => {
    let live = true
    const timer = setTimeout(() => {
      fetchEmployees(
        { search: query.trim() || undefined, status: "ACTIVE" },
        { page: 1, limit: 30 }
      )
        .then((page) => {
          if (!live) return
          setOptions(
            page.data
              .filter((e) => !exclude?.includes(e.uniqueId))
              .map((e) => ({
                value: e.uniqueId,
                label: `${e.fullName} · ${e.employeeNumber}`,
              }))
          )
        })
        .catch(() => live && setOptions([]))
    }, 250)
    return () => {
      live = false
      clearTimeout(timer)
    }
    // exclude is compared by content so a new array each render is fine
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, exclude?.join(",")])

  // The chosen employee stays in the list when a new search leaves it out.
  const shown =
    chosen && !options.some((o) => o.value === chosen.value)
      ? [chosen, ...options]
      : options

  return (
    <ComboboxSelect
      id={id}
      className="w-full"
      options={shown}
      value={value}
      placeholder={t("employees.picker.placeholder")}
      searchPlaceholder={t("employees.picker.search")}
      aria-invalid={invalid}
      onSearchChange={setQuery}
      onValueChange={(next) => {
        setChosen(shown.find((o) => o.value === next) ?? null)
        onChange(next)
      }}
    />
  )
}
