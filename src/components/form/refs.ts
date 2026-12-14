/** Helpers for pickers over references to other records. */

/** Combobox value for "none": no parent, reports to no one and so on. */
export const NONE = "__none__"

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** A reference to another record, as the API returns it. */
export type Ref = { uniqueId: string; code?: string | null; name: string }

/** The name alone; generated codes mean nothing to the people reading it. */
export function refLabel(ref: Ref): string {
  return ref.name
}

export function refOptions(refs: Ref[], noneLabel?: string, exclude?: string) {
  const options = refs
    .filter((r) => r.uniqueId !== exclude)
    .map((r) => ({ value: r.uniqueId, label: refLabel(r) }))
  return noneLabel ? [{ value: NONE, label: noneLabel }, ...options] : options
}

/** Keeps a saved reference selectable even if it is no longer among the options. */
export function withCurrent<R extends Ref>(
  refs: R[],
  current: R | null | undefined
) {
  if (!current || refs.some((r) => r.uniqueId === current.uniqueId)) return refs
  return [current, ...refs]
}

export const fromNone = (value: string) => (value === NONE ? null : value)
