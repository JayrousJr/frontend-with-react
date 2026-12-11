import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { StatusPage } from "@/components/status-page"
import { Button } from "@/components/ui/button"
import { DocumentTitle } from "@/components/document-title"
import { ROUTES } from "@/routes/routeConstants"

const NotFoundPage = () => {
  const { t } = useTranslation()

  return (
    <>
      <DocumentTitle title="404" />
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
