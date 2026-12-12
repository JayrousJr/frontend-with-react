import type { FieldValues, Path, UseFormReturn } from "react-hook-form"
import { toast } from "sonner"
import i18n from "@/config/i18n"
import { GraphQLRequestError } from "@/services/api"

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
      form.setError(field as Path<T>, { message: messages.join(" ") })
      shown++
    }
  }
  if (shown === 0) {
    toast.error(err instanceof Error ? err.message : i18n.t("general_error"))
  }
}
