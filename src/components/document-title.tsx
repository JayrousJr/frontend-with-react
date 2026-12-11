import { useEffect } from "react"
import { useMatches } from "react-router"
import { useSettings } from "@/context/settings-context"

/** A route's `handle.title`, already translated, or a function of loader data. */
export type TitleHandle = string | ((data: unknown) => string | undefined)

/** Sets the browser tab title. The app is internal, so search engines are kept out. */
export function DocumentTitle({ title }: { title?: string }) {
  const { settings } = useSettings()
  const full = title ? `${title} | ${settings.appName}` : settings.appName

  useEffect(() => {
    document.title = full
  }, [full])

  return null
}

/** Uses the deepest matched route's `handle.title`. Rendered once per layout. */
export function RouteTitle() {
  const matches = useMatches()
  const title = matches.reduce<string | undefined>((acc, match) => {
    const handle = (match.handle as { title?: TitleHandle } | undefined)?.title
    if (!handle) return acc
    return typeof handle === "function" ? (handle(match.data) ?? acc) : handle
  }, undefined)
  return <DocumentTitle title={title} />
}
