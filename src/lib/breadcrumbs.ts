import { matchRoutes, type RouteObject, type UIMatch } from "react-router"

import type { TitleHandle } from "@/components/document-title"

export type Crumb = { href: string; label: string }

/** Database ids and other opaque segments that make poor labels. */
export function isIdSegment(segment: string): boolean {
  return segment.length >= 16 && /\d/.test(segment) && /^[\w-]+$/.test(segment)
}

function titleOf(handle: unknown, data: unknown): string | undefined {
  const title = (handle as { title?: TitleHandle } | undefined)?.title
  if (!title) return undefined
  if (typeof title === "string") return title
  try {
    return title(data) || undefined
  } catch {
    return undefined
  }
}

/**
 * One crumb per path segment. The last takes the current page's title, which
 * may come from its loaded data (an employee's name, a request number);
 * earlier ones take the title of the route at that path. Segments with no
 * titled route show as the segment itself, or `idLabel` for ids.
 */
export function buildCrumbs(
  pathname: string,
  matches: UIMatch[],
  tree: RouteObject[],
  idLabel: string
): Crumb[] {
  const segments = pathname.split("/").filter(Boolean)
  const leaf = matches.reduce<string | undefined>(
    (acc, m) => titleOf(m.handle, m.data) ?? acc,
    undefined
  )
  return segments.map((segment, index) => {
    const href = "/" + segments.slice(0, index + 1).join("/")
    let label: string | undefined
    if (index === segments.length - 1) {
      label = leaf
    } else {
      const found = matchRoutes(tree, href)
      const last = found?.[found.length - 1]
      // Only a route for exactly this path names it; a catch-all doesn't.
      if (last && last.pathname === href && last.route.path !== "*") {
        label = titleOf(last.route.handle, undefined)
      }
    }
    if (!label) {
      label = isIdSegment(segment)
        ? idLabel
        : segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, " ")
    }
    return { href, label }
  })
}
