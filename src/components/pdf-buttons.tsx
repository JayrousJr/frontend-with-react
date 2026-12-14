import { useState } from "react"
import { useTranslation } from "react-i18next"
import { DownloadIcon, Loader2Icon, PrinterIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { getPdf } from "@/services/documents"

/** Print (opens the server's PDF in a new tab) and download buttons. */
export function PdfButtons({ path }: { path: string }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState<"open" | "download" | null>(null)
  const run = async (mode: "open" | "download") => {
    setBusy(mode)
    try {
      await getPdf(path, mode)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("pdf.failed"))
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        disabled={busy !== null}
        onClick={() => run("download")}
      >
        {busy === "download" ? (
          <Loader2Icon className="animate-spin" />
        ) : (
          <DownloadIcon />
        )}
        {t("pdf.download")}
      </Button>
      <Button disabled={busy !== null} onClick={() => run("open")}>
        {busy === "open" ? (
          <Loader2Icon className="animate-spin" />
        ) : (
          <PrinterIcon />
        )}
        {t("pdf.print")}
      </Button>
    </div>
  )
}
