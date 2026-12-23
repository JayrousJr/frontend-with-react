import { useState } from "react"
import { useTranslation } from "react-i18next"
import { PencilIcon } from "lucide-react"
import { toast } from "sonner"

import { FormDialog } from "@/components/form/form-kit"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { WardPicker } from "@/components/ward-picker"
import { wardLabel, type Ward } from "@/services/locations"

/**
 * An employee's home ward, with a button to change it. `save` stores the
 * chosen ward and returns it as saved.
 */
export function HomeWard({
  ward,
  canEdit,
  save,
  onSaved,
}: {
  ward: Ward | null
  canEdit: boolean
  save: (wardUniqueId: string) => Promise<Ward | null>
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [chosen, setChosen] = useState<string | null>(ward?.uniqueId ?? null)
  const [busy, setBusy] = useState(false)
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className={ward ? undefined : "text-muted-foreground"}>
        {ward ? wardLabel(ward) : t("locations.none")}
      </span>
      {canEdit && (
        <Button
          variant="ghost"
          size="icon"
          className="size-7"
          aria-label={t("locations.home")}
          onClick={() => {
            setChosen(ward?.uniqueId ?? null)
            setOpen(true)
          }}
        >
          <PencilIcon className="size-3.5" />
        </Button>
      )}
      {open && (
        <FormDialog
          title={t("locations.home")}
          onClose={() => setOpen(false)}
          isSubmitting={busy}
          onSubmit={async (e) => {
            e.preventDefault()
            if (!chosen) {
              toast.error(t("locations.pick_ward"))
              return
            }
            setBusy(true)
            try {
              await save(chosen)
              toast.success(t("locations.saved"))
              setOpen(false)
              onSaved()
            } catch (err) {
              toast.error(
                err instanceof Error ? err.message : t("general_error")
              )
            } finally {
              setBusy(false)
            }
          }}
        >
          <Field>
            <FieldLabel>{t("locations.ward")}</FieldLabel>
            <WardPicker
              value={chosen}
              initial={ward}
              onChange={(w) => setChosen(w)}
            />
            <FieldDescription>{t("locations.home_help")}</FieldDescription>
          </Field>
        </FormDialog>
      )}
    </span>
  )
}
