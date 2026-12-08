import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { ArrowUpRightIcon } from "lucide-react"

import { useAuth } from "@/context/auth-context"
import { navMain } from "@/lib/exports"
import { hasEveryPermission } from "@/lib/permissions"
import { ROUTES } from "@/routes/routeConstants"

const DashboardPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()

  // Same permission filter as the sidebar, flattened into shortcuts. The
  // dashboard home itself is skipped since the user is already here.
  const shortcuts = navMain.flatMap((section) =>
    (section.items ?? [])
      .filter(
        (item) =>
          item.url !== ROUTES.DASHBOARD &&
          hasEveryPermission(user, [
            ...(section.requiredPermissions ?? []),
            ...(item.requiredPermissions ?? []),
          ])
      )
      .map((item) => ({ ...item, section: section.title() }))
  )

  return (
    <div className="flex flex-col gap-8 p-2 md:p-4">
      <div>
        <h1 className="text-2xl font-semibold">
          {t("dashboardHome.greeting", { name: user?.firstName ?? "" })}
        </h1>
        <p className="mt-1 text-muted-foreground">
          {t("dashboardHome.role_line", {
            role: user?.role ?? "",
            count: user?.permissions?.length ?? 0,
          })}
        </p>
      </div>

      <section>
        <h2 className="mb-3 font-mono text-xs tracking-wide text-muted-foreground uppercase">
          {t("dashboardHome.shortcuts")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shortcuts.map((item) => (
            <li key={item.id}>
              <Link
                to={item.url}
                className="group flex items-center justify-between rounded-md border bg-card px-4 py-3 transition-colors hover:border-foreground/25"
              >
                <span>
                  <span className="block text-xs text-muted-foreground">
                    {item.section}
                  </span>
                  <span className="font-medium">{item.title()}</span>
                </span>
                <ArrowUpRightIcon className="size-4 text-muted-foreground transition-colors group-hover:text-signal" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export default DashboardPage
