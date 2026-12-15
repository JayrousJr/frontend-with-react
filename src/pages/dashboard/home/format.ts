/** Decimal strings from the API as numbers. */
export const num = (value: string | number | null | undefined): number =>
  value === null || value === undefined ? 0 : Number(value)

/** A month such as "2026-11" as "Nov 2026" in the current language. */
export function monthLabel(period: string, locale: string, short = false) {
  const [y, m] = period.split("-").map(Number)
  return new Intl.DateTimeFormat(locale, {
    month: short ? "short" : "long",
    year: short ? "2-digit" : "numeric",
  }).format(new Date(y, m - 1, 1))
}
