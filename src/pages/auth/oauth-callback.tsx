import { useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "react-router"
import { StatusPage } from "@/components/status-page"
import LoadingPage from "@/components/loading-page"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/auth-context"
import { ROUTES } from "@/routes/routeConstants"
import { useTranslation } from "react-i18next"

/**
 * Lands the browser after an OAuth provider round-trip. The backend puts
 * tokens (or an error) in the URL fragment — fragments never hit server logs
 * or Referer headers — and this page trades them for a session.
 */
const OauthCallback = () => {
  const { login } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation()

  // Read the fragment once, synchronously, before anything can re-render.
  // Only the access token rides in the fragment — the refresh token arrived
  // as an HttpOnly cookie set by the backend during the redirect.
  const [fragment] = useState(
    () => new URLSearchParams(window.location.hash.slice(1))
  )
  const accessToken = fragment.get("accessToken")
  // The backend refuses to create an account while self-registration is off.
  const refused = fragment.get("error") === "registration_disabled"
  const [failed, setFailed] = useState(!accessToken)
  const handled = useRef(false)

  useEffect(() => {
    // Scrub the tokens out of the address bar and browser history.
    window.history.replaceState(null, "", window.location.pathname)

    if (handled.current || !accessToken) return
    handled.current = true

    login(accessToken)
      .then(() => navigate(ROUTES.DASHBOARD, { replace: true }))
      .catch(() => setFailed(true))
  }, [login, navigate, accessToken])

  if (failed) {
    return (
      <StatusPage
        code="OAuth"
        title={t("auth.oauth_failed")}
        message={
          refused
            ? t("auth.registration_closed.message")
            : t("auth.oauth_failed_message")
        }
        action={
          <Button asChild>
            <Link to={ROUTES.LOGIN}>{t("auth.back_to_login")}</Link>
          </Button>
        }
      />
    )
  }

  return <LoadingPage />
}

export default OauthCallback
