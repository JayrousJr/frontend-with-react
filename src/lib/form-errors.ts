import type { FieldValues, Path, UseFormReturn } from "react-hook-form"
import { toast } from "sonner"
import i18n from "@/config/i18n"
import { GraphQLRequestError } from "@/services/api"

/**
 * Server messages name the field as the API spells it ("effectiveFrom
 * cannot be before the hire date"). Under the input itself that reads as
 * code, so the name becomes "This field".
 */
function withoutFieldName(message: string, field: string): string {
  const name = field.split(".").pop() ?? field
  const pattern = new RegExp(
    `\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`
  )
  return message.replace(pattern, i18n.t("form.this_field"))
}

/**
 * Shows a failed save: each server field error the form has an input for
 * goes under that input, and anything else becomes a toast. `fields` lists
 * the form's field names as the server spells them (e.g. "code",
 * "organisation.tin").
 */
export function showSaveError<T extends FieldValues>(
  form: UseFormReturn<T>,
  err: unknown,
  fields: readonly string[]
): void {
  const fieldErrors =
    err instanceof GraphQLRequestError
      ? (err.errors[0]?.extensions?.errors ?? [])
      : []
  let shown = 0
  for (const { field, messages } of fieldErrors) {
    if (fields.includes(field)) {
      form.setError(field as Path<T>, {
        message: messages.map((m) => withoutFieldName(m, field)).join(" "),
      })
      shown++
    }
  }
  if (shown === 0) {
    toast.error(err instanceof Error ? err.message : i18n.t("general_error"))
  }
}
