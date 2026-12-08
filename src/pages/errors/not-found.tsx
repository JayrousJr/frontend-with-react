import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import LoadingPage from "@/components/loading-page"
import { StatusPage } from "@/components/status-page"
import { Button } from "@/components/ui/button"
import { Seo } from "@/components/seo"
import { ROUTES } from "@/routes/routeConstants"
import { resolveRedirect } from "@/services/content"

const NotFoundPage = () => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [checking, setChecking] = useState(true)
  const { t } = useTranslation()

  useEffect(() => {
    let active = true

    // A 404 is often just a URL that moved: consult the backend's redirect map
    // before showing an error, so renamed slugs keep working (and keep the
    // ranking the old URL earned).
    resolveRedirect(pathname)
      .then((redirect) => {
        if (!active) return
        if (redirect) navigate(redirect.toPath, { replace: true })
        else setChecking(false)
      })
      .catch(() => {
        if (active) setChecking(false)
      })

    return () => {
      active = false
    }
  }, [pathname, navigate])

  if (checking) return <LoadingPage />

  return (
    <>
      {/* Soft 404s must never be indexed. */}
      <Seo title="404" noindex />
      <StatusPage
        code="404"
        title={t("errors.not_found.title")}
        message={t("errors.not_found.message")}
        action={
          <Button asChild>
            <Link to={ROUTES.HOME}>{t("errors.go_home")}</Link>
          </Button>
        }
      />
    </>
  )
}

export default NotFoundPage
