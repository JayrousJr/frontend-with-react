import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { FileUpload, type UploadHandlerOptions } from "@/components/file-upload"
import { ConfirmDialog } from "@/components/form/form-kit"
import { SignaturePad } from "@/components/signature-pad"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuthenticatedImage } from "@/hooks/use-authenticated-image"
import { formatFileSize } from "@/lib/format"
import {
  MAX_UPLOAD_SIZE,
  fetchMySignature,
  saveMySignature,
  setMySignature,
  type Signature,
} from "@/services/account"

/**
 * The signed-in user's own signature: drawn on the pad or uploaded as an
 * image. Only they can see it.
 */
export function SignatureCard() {
  const { t } = useTranslation()
  const [signature, setSignature] = useState<Signature | null>(null)
  const [loading, setLoading] = useState(true)
  const [replacing, setReplacing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const src = useAuthenticatedImage(
    signature ? `/files/download/${signature.uri.replace(/^\//, "")}` : null
  )

  useEffect(() => {
    let live = true
    fetchMySignature()
      .then((found) => live && setSignature(found))
      .catch(() => live && toast.error(t("general_error")))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [t])

  function saved(result: { message: string; signature: Signature | null }) {
    setSignature(result.signature)
    setReplacing(false)
    toast.success(result.message)
  }

  async function savePad(png: Blob) {
    try {
      saved(await saveMySignature(png, "signature.png"))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }

  // Throwing keeps the failed file on the upload card with its message.
  async function saveUpload(file: File, options: UploadHandlerOptions) {
    saved(await saveMySignature(file, file.name, options))
  }

  const editing = !signature || replacing

  return (
    <Card className="mt-2">
      <CardHeader>
        <CardTitle>{t("signature.title")}</CardTitle>
        <CardDescription>{t("signature.text")}</CardDescription>
        {signature && !replacing && (
          <CardAction className="flex gap-2">
            <Button variant="outline" onClick={() => setReplacing(true)}>
              {t("signature.replace")}
            </Button>
            <Button variant="outline" onClick={() => setRemoving(true)}>
              {t("signature.remove")}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-44 w-full" />
        ) : !editing ? (
          <div className="flex h-44 items-center justify-center rounded-md border bg-white p-4">
            {src ? (
              <img
                src={src}
                alt={t("signature.title")}
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <Skeleton className="h-24 w-64" />
            )}
          </div>
        ) : (
          <Tabs defaultValue="draw">
            <div className="flex items-center justify-between gap-2">
              <TabsList variant="line">
                <TabsTrigger value="draw">{t("signature.draw")}</TabsTrigger>
                <TabsTrigger value="upload">
                  {t("signature.upload")}
                </TabsTrigger>
              </TabsList>
              {replacing && (
                <Button variant="ghost" onClick={() => setReplacing(false)}>
                  {t("actions.cancel")}
                </Button>
              )}
            </div>
            <TabsContent value="draw" className="mt-3">
              <SignaturePad onSave={savePad} />
            </TabsContent>
            <TabsContent value="upload" className="mt-3">
              <FileUpload
                accept="image/png,image/jpeg,image/webp"
                maxSize={MAX_UPLOAD_SIZE}
                onUpload={saveUpload}
                label={t("actions.click_to_upload")}
                description={t("signature.upload_hint", {
                  size: formatFileSize(MAX_UPLOAD_SIZE),
                })}
              />
            </TabsContent>
          </Tabs>
        )}
      </CardContent>
      {removing && (
        <ConfirmDialog
          title={t("signature.remove_title")}
          description={t("signature.remove_text")}
          confirmLabel={t("signature.remove")}
          onClose={() => setRemoving(false)}
          onConfirm={async () => {
            const result = await setMySignature(null)
            setSignature(null)
            return result.message
          }}
        />
      )}
    </Card>
  )
}
