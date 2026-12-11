import type { ReactNode } from "react"
import { Link } from "react-router"

import { logo } from "@/lib/exports"
import { useSettings } from "@/context/settings-context"
import { ROUTES } from "@/routes/routeConstants"

/** Centered single-card layout for the smaller auth screens. */
export function AuthShell({ children }: { children: ReactNode }) {
  const { settings } = useSettings()
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 bg-muted p-6 md:p-10">
      <Link to={ROUTES.HOME} className="flex items-center gap-2">
        <img src={logo} alt="" className="size-7" />
        <span className="font-mono text-sm font-semibold">
          {settings.appName}
        </span>
      </Link>
      <div className="w-full max-w-sm">{children}</div>
    </div>
  )
}
