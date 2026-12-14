/**
 * How well a menu link matches the current address, or -1 when it does not.
 * The path must be the same or a parent ("/employees" matches
 * "/employees/42"), and every query parameter on the link must be present
 * ("?view=awaiting"). Longer paths and more parameters score higher, so the
 * most specific link wins: "/employees/new" over "/employees".
 */
export function matchScore(url: string, pathname: string, search: string) {
  const [path, query = ""] = url.split("?")
  if (path === "#" || !path) return -1
  const samePath = pathname === path
  const parent = pathname.startsWith(path.endsWith("/") ? path : `${path}/`)
  if (!samePath && !parent) return -1
  const wanted = new URLSearchParams(query)
  const current = new URLSearchParams(search)
  for (const [key, value] of wanted) {
    if (current.get(key) !== value) return -1
  }
  return path.length * 10 + [...wanted].length * 2 + (samePath ? 1 : 0)
}
