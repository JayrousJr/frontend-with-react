import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from "react-hook-form"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

/**
 * Pieces the record dialogs share: pickers over references, a textarea and
 * a switch bound to react-hook-form, the dialog frame and a confirmation.
 */

export function TextareaField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  rows = 2,
}: {
  control: Control<T>
  name: Path<T>
  label: string
  description?: string
  rows?: number
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Textarea
            {...field}
            id={name}
            rows={rows}
            aria-invalid={fieldState.invalid || undefined}
          />
          {description && <FieldDescription>{description}</FieldDescription>}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}

export function SwitchField<T extends FieldValues>({
  control,
  name,
  label,
  description,
}: {
  control: Control<T>
  name: Path<T>
  label: string
  description?: string
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor={name}>{label}</FieldLabel>
            {description && <FieldDescription>{description}</FieldDescription>}
          </FieldContent>
          <Switch
            id={name}
            checked={Boolean(field.value)}
            onCheckedChange={field.onChange}
          />
        </Field>
      )}
    />
  )
}

export function FormDialog({
  title,
  description,
  onClose,
  onSubmit,
  isSubmitting,
  submitLabel,
  hideSubmit,
  wide,
  children,
}: {
  title: string
  description?: string
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
  isSubmitting: boolean
  submitLabel?: string
  /** For dialogs that save some other way, e.g. when an upload finishes */
  hideSubmit?: boolean
  wide?: boolean
  children: React.ReactNode
}) {
  const { t } = useTranslation()
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          "max-h-[90vh] overflow-y-auto",
          wide ? "sm:max-w-2xl" : "sm:max-w-lg"
        )}
      >
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && (
              <DialogDescription>{description}</DialogDescription>
            )}
          </DialogHeader>
          <FieldGroup>{children}</FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("actions.cancel")}
            </Button>
            {!hideSubmit && (
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? t("actions.saving")
                  : (submitLabel ?? t("actions.save"))}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Asks before an action and shows its result as a toast. Destructive by
 * default, with a Delete button.
 */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  destructive = true,
  onClose,
  onConfirm,
}: {
  title: string
  description: string
  confirmLabel?: string
  destructive?: boolean
  onClose: () => void
  /** Resolves with the success message */
  onConfirm: () => Promise<string>
}) {
  const { t } = useTranslation()
  async function confirm() {
    try {
      toast.success(await onConfirm())
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      onClose()
    }
  }
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("actions.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            className={cn(
              destructive && "bg-destructive text-white hover:bg-destructive/90"
            )}
            onClick={confirm}
          >
            {confirmLabel ?? t("rbac.delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
