import { Link } from "react-router"
import { useTranslation } from "react-i18next"

import { StatusPage } from "@/components/status-page"
import { Button } from "@/components/ui/button"
import { ROUTES } from "@/routes/routeConstants"

const ForbiddenPage = () => {
  const { t } = useTranslation()
  return (
    <StatusPage
      code="403"
      title={t("errors.forbidden.title")}
      message={t("errors.forbidden.message")}
      action={
        <Button asChild>
          <Link to={ROUTES.DASHBOARD}>{t("errors.forbidden.action")}</Link>
        </Button>
      }
    />
  )
}

export default ForbiddenPage
