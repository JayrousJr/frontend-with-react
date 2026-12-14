import type { RouteObject } from "react-router"

/**
 * The app's route tree, registered by `routes.tsx` once the router exists.
 * The breadcrumbs look up titles in it; importing `routes.tsx` from the
 * layout instead would be a circular import.
 */
let tree: RouteObject[] = []

export function setRouteTree(next: RouteObject[]) {
  tree = next
}

export function getRouteTree(): RouteObject[] {
  return tree
}
