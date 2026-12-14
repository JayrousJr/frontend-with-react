import { useState } from "react"

import { llogo } from "@/lib/exports"
import { API_URL } from "@/lib/api-url"
import { useSettings } from "@/context/settings-context"

/**
 * Right-hand panel of the login and sign-up cards (hidden on mobile): the
 * organisation's logo on a light background. The logo comes from a public
 * endpoint, since nobody is signed in yet; without one uploaded, the app's
 * own icon and name stand in.
 */
export function AuthSidePanel() {
  const { settings } = useSettings()
  const [failed, setFailed] = useState(false)
  const showLogo = Boolean(settings.logoUri) && !failed
  const name = settings.organisationName || settings.appName

  return (
    <div className="relative hidden items-center justify-center border-l bg-muted p-8 md:flex">
      {showLogo ? (
        <img
          // The uri in the query string changes with the logo, so a new
          // upload is not hidden behind the browser cache.
          src={`${API_URL}/branding/logo?v=${encodeURIComponent(settings.logoUri ?? "")}`}
          alt={name}
          className="max-h-64 w-full object-contain"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="flex flex-col items-center gap-3 text-center">
          <img src={llogo} alt="" className="size" />
          {/* <span className="text-xl font-semibold">{name}</span> */}
        </div>
      )}
    </div>
  )
}
