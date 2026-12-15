import type { TFunction } from "i18next"

import { ROUTES } from "@/routes/routeConstants"
import type { Roster } from "@/services/shifts"

/** The typed title, or "<unit> Roster" when there is none. */
export const rosterTitle = (
  roster: Pick<Roster, "title" | "orgUnit">,
  t: TFunction
) =>
  roster.title ||
  t("shifts.rosters.default_title", { unit: roster.orgUnit.name })

export const rosterPath = (uniqueId: string) =>
  ROUTES.ROSTER.replace(":uniqueId", encodeURIComponent(uniqueId))

/** 2730 minutes as "45.5". */
export function hours(minutes: number): string {
  const tenths = Math.round(minutes / 6)
  return tenths % 10 === 0 ? String(tenths / 10) : (tenths / 10).toFixed(1)
}

/** Grid colours for each palette key a shift type can take. */
export const SHIFT_COLOUR_CLASSES: Record<string, string> = {
  blue: "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100",
  teal: "bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-100",
  green: "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100",
  amber: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  orange:
    "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-100",
  rose: "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-100",
  violet:
    "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100",
  slate: "bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-slate-100",
}

export const colourClass = (colour: string) =>
  SHIFT_COLOUR_CLASSES[colour] ?? SHIFT_COLOUR_CLASSES.slate
