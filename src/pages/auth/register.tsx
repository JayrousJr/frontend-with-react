import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import LoadingPage from "@/components/loading-page"
import { SignupForm } from "@/components/signup-form"
import { StatusPage } from "@/components/status-page"
import { Button } from "@/components/ui/button"
import { useSettings } from "@/context/settings-context"
import { ROUTES } from "@/routes/routeConstants"

const Register = () => {
  const { t } = useTranslation()
  const { settings, isLoading } = useSettings()

  if (isLoading) return <LoadingPage />

  // HR creates accounts unless an administrator opened self-registration.
  if (!settings.allowSelfRegistration) {
    return (
      <StatusPage
        code="403"
        title={t("auth.registration_closed.title")}
        message={t("auth.registration_closed.message")}
        action={
          <Button asChild>
            <Link to={ROUTES.LOGIN}>{t("auth.back_to_login")}</Link>
          </Button>
        }
      />
    )
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted p-6 md:p-10">
      <div className="w-full max-w-sm md:max-w-4xl">
        <SignupForm />
      </div>
    </div>
  )
}

export default Register
