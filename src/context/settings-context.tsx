/* eslint-disable react-refresh/only-export-components */
import * as React from "react"
import i18next from "i18next"
import { applyBrand } from "@/lib/brand"
import { setDisplaySettings } from "@/lib/format"
import {
  DEFAULT_PUBLIC_SETTINGS,
  fetchPublicSettings,
  type PublicSettings,
} from "@/services/settings"

type SettingsContextValue = {
  settings: PublicSettings
  isLoading: boolean
  /** Reload after an administrator saves new settings. */
  refresh: () => Promise<void>
}

const SettingsContext = React.createContext<SettingsContextValue | undefined>(
  undefined
)

/**
 * Loads the public settings (app name, defaults, sign-in options) once per
 * page load. Until they arrive, and if the request fails, the defaults apply.
 */
export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = React.useState(DEFAULT_PUBLIC_SETTINGS)
  const [isLoading, setIsLoading] = React.useState(true)

  const apply = React.useCallback((next: PublicSettings) => {
    // Before the re-render, so every date and amount in it uses the new values.
    setDisplaySettings(next)
    applyBrand(next.primaryColor)
    setSettings(next)
  }, [])

  const refresh = React.useCallback(async () => {
    apply(await fetchPublicSettings())
  }, [apply])

  React.useEffect(() => {
    let active = true
    fetchPublicSettings()
      .then((next) => {
        if (active) apply(next)
      })
      .catch(() => {
        // Keep the defaults; the sign-in page still works with them.
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [apply])

  // Someone who never picked a language gets the organisation's default.
  // A signed-in user's own preference is applied by AuthProvider instead.
  React.useEffect(() => {
    if (!localStorage.getItem("preferredLocale")) {
      void i18next.changeLanguage(settings.defaultLocale)
    }
  }, [settings.defaultLocale])

  const value = React.useMemo(
    () => ({ settings, isLoading, refresh }),
    [settings, isLoading, refresh]
  )
  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  )
}

export function useSettings(): SettingsContextValue {
  const context = React.useContext(SettingsContext)
  if (!context) {
    throw new Error("useSettings must be used inside SettingsProvider")
  }
  return context
}
