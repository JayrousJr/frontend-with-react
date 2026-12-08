import { useEffect } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { StatusPage } from "@/components/status-page"
import ForbiddenPage from "@/pages/errors/forbidden"
import NotFoundPage from "@/pages/errors/not-found"
import { reportError } from "@/lib/error-reporting"
import { isRouteErrorResponse, useRouteError } from "react-router"

function ChunkLoadError() {
  const { t } = useTranslation()
  return (
    <StatusPage
      code={t("errors.update.code")}
      title={t("errors.update.title")}
      message={t("errors.update.message")}
      action={
        <Button onClick={() => window.location.reload()}>
          {t("errors.update.action")}
        </Button>
      }
    />
  )
}

function GenericError({ status }: { status?: number }) {
  const { t } = useTranslation()
  return (
    <StatusPage
      code={status ? String(status) : t("errors.generic.code")}
      title={t("errors.generic.title")}
      message={t("errors.generic.message")}
      action={
        <Button asChild>
          <a href="/">{t("errors.go_home")}</a>
        </Button>
      }
    />
  )
}

const RouterErrorBoundary = () => {
  const error = useRouteError()

  const isChunkLoadError =
    error instanceof Error &&
    (error.message.includes("Failed to fetch dynamically imported module") ||
      error.message.includes("Importing a module script failed") ||
      error.message.includes("Loading chunk"))

  // Report genuine crashes only — 404/403 and stale-chunk reloads after a
  // deploy are expected traffic, not bugs.
  const isExpected = isChunkLoadError || isRouteErrorResponse(error)
  useEffect(() => {
    if (!isExpected) reportError(error)
  }, [error, isExpected])

  // Chunk load failure — new deploy invalidated old JS chunks
  if (isChunkLoadError) {
    return <ChunkLoadError />
  }

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) return <NotFoundPage />
    if (error.status === 403) return <ForbiddenPage />
    return <GenericError status={error.status} />
  }

  return <GenericError />
}

export default RouterErrorBoundary
