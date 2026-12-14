import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { FileUpload, type UploadHandlerOptions } from "@/components/file-upload"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { useSettings } from "@/context/settings-context"
import { useAuthenticatedImage } from "@/hooks/use-authenticated-image"
import { formatFileSize } from "@/lib/format"
import { MAX_UPLOAD_SIZE } from "@/services/account"
import { setLogo, uploadLogo } from "@/services/settings"

/**
 * The logo printed at the top of letters, certificates and payslips. It
 * saves as soon as the upload finishes, apart from the rest of the form.
 */
export function LogoSetting({
  logoUri,
  canManage,
}: {
  logoUri: string | null
  canManage: boolean
}) {
  const { t } = useTranslation()
  const { refresh } = useSettings()
  const [uri, setUri] = useState(logoUri)
  const [removing, setRemoving] = useState(false)
  const src = useAuthenticatedImage(uri ? `/files/download/${uri}` : null)

  async function upload(file: File, options: UploadHandlerOptions) {
    const saved = await uploadLogo(file, options)
    setUri(saved.logoUri)
    await refresh()
    toast.success(t("systemSettings.organisation.logo_saved"))
  }

  async function remove() {
    setRemoving(true)
    try {
      const saved = await setLogo(null)
      setUri(saved.logoUri)
      await refresh()
      toast.success(t("systemSettings.organisation.logo_removed"))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setRemoving(false)
    }
  }

  return (
    <Field>
      <FieldLabel>{t("systemSettings.organisation.logo")}</FieldLabel>
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex h-24 w-40 items-center justify-center rounded-md border bg-muted/30 p-2">
          {src ? (
            <img
              src={src}
              alt={t("systemSettings.organisation.logo")}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <span className="text-center text-xs text-muted-foreground">
              {t("systemSettings.organisation.no_logo")}
            </span>
          )}
        </div>
        {canManage && (
          <div className="min-w-64 flex-1 space-y-2">
            <FileUpload
              accept="image/png,image/jpeg,image/webp,image/gif"
              maxSize={MAX_UPLOAD_SIZE}
              onUpload={upload}
              label={t("actions.click_to_upload")}
              description={t("systemSettings.organisation.logo_hint", {
                size: formatFileSize(MAX_UPLOAD_SIZE),
              })}
            />
            {uri && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive"
                disabled={removing}
                onClick={remove}
              >
                <Trash2Icon />
                {t("systemSettings.organisation.remove_logo")}
              </Button>
            )}
          </div>
        )}
      </div>
      <FieldDescription>
        {t("systemSettings.organisation.logo_description")}
      </FieldDescription>
    </Field>
  )
}
