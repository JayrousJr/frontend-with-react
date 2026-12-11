import { Link } from "react-router"
import { useTranslation } from "react-i18next"

import { logo } from "@/lib/exports"
import { useSettings } from "@/context/settings-context"
import { ROUTES } from "@/routes/routeConstants"

/** Right-hand panel of the login and sign-up cards (hidden on mobile). */
export function AuthSidePanel() {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const points = ["employees", "payroll", "leave"] as const

  return (
    <div className="relative hidden flex-col justify-between bg-primary p-8 text-primary-foreground md:flex">
      <Link to={ROUTES.HOME} className="flex items-center gap-2">
        <img src={logo} alt="" className="size-7" />
        <span className="font-mono text-sm font-semibold">
          {settings.appName}
        </span>
      </Link>
      <div>
        <p className="mb-5 font-mono text-lg leading-snug font-medium">
          {t("auth.panel.title")}
        </p>
        <ul className="space-y-2.5 text-sm opacity-75">
          {points.map((p) => (
            <li key={p} className="flex gap-2.5">
              <span className="mt-1.5 size-1.5 shrink-0 bg-signal" />
              {t(`auth.panel.${p}`)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
