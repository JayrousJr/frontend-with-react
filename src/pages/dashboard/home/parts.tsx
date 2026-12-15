import type { ReactNode } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"
import type { Priority } from "@/services/dashboard"

/**
 * A titled block of the dashboard. Sections are separated by a rule, not
 * boxed, so the page reads as one report.
 */
export function Section({
  id,
  title,
  description,
  aside,
  children,
}: {
  id: string
  title: string
  description?: ReactNode
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-t pt-5 pb-4">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-base font-semibold">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 max-w-3xl text-sm text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {aside}
      </div>
      <div className="space-y-6">{children}</div>
    </section>
  )
}

/** A sub-heading inside a section. */
export function Sub({
  title,
  aside,
  children,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h3 className="text-sm font-medium">{title}</h3>
        {aside && <div className="text-sm">{aside}</div>}
      </div>
      {children}
    </div>
  )
}

/**
 * How a figure moved against the previous period. `goodWhen` says which
 * direction is welcome; only the unwelcome one is coloured.
 */
export function Change({
  now,
  before,
  goodWhen = "none",
  format = (n) => n.toLocaleString(),
  label,
}: {
  now: number
  before: number
  goodWhen?: "up" | "down" | "none"
  format?: (n: number) => string
  label?: string
}) {
  const { t } = useTranslation()
  const diff = now - before
  if (diff === 0) {
    return (
      <span className="text-muted-foreground">
        {t("dash.no_change")}
        {label ? ` ${label}` : ""}
      </span>
    )
  }
  const bad =
    (goodWhen === "up" && diff < 0) || (goodWhen === "down" && diff > 0)
  return (
    <span
      className={cn(
        "tabular-nums",
        bad ? "text-destructive" : "text-muted-foreground"
      )}
    >
      {diff > 0 ? "+" : "−"}
      {format(Math.abs(diff))}
      {label ? ` ${label}` : ""}
    </span>
  )
}

/**
 * One headline figure: label, value and how it compares. The value links
 * to the records behind it.
 */
export function Figure({
  label,
  value,
  to,
  note,
}: {
  label: string
  value: ReactNode
  to?: string
  note?: ReactNode
}) {
  const body = (
    <>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      {note && <div className="mt-0.5 text-xs">{note}</div>}
    </>
  )
  return to ? (
    <Link
      to={to}
      className="block rounded-sm px-3 py-2 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
    >
      {body}
    </Link>
  ) : (
    <div className="px-3 py-2">{body}</div>
  )
}

/** A row of figures divided by thin rules. */
export function Figures({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 divide-y border-y sm:grid-cols-3 sm:divide-y-0 lg:flex lg:divide-x [&>*]:flex-1">
      {children}
    </div>
  )
}

const PRIORITY_DOT: Record<Priority, string> = {
  HIGH: "bg-destructive",
  MEDIUM: "bg-amber-500",
  LOW: "bg-muted-foreground/40",
}

export function PriorityMark({ priority }: { priority: Priority }) {
  const { t } = useTranslation()
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
      <span
        aria-hidden
        className={cn("size-2 rounded-full", PRIORITY_DOT[priority])}
      />
      {t(`dash.priority.${priority}`)}
    </span>
  )
}

/** "in 5 days", "today", "3 days overdue". */
export function DueText({ days }: { days: number | null | undefined }) {
  const { t } = useTranslation()
  if (days === null || days === undefined) return null
  if (days < 0) {
    return (
      <span className="text-destructive">
        {t("dash.overdue_by", { count: -days })}
      </span>
    )
  }
  if (days === 0) return <span>{t("dash.due_today")}</span>
  return (
    <span className="text-muted-foreground">
      {t("dash.due_in", { count: days })}
    </span>
  )
}

/** Who is responsible: up to three names, then "+N". */
export function Owners({ names, total }: { names: string[]; total: number }) {
  const { t } = useTranslation()
  if (names.length === 0) {
    return <span className="text-muted-foreground">{t("dash.no_owner")}</span>
  }
  const more = total - names.length
  return (
    <span>
      {names.join(", ")}
      {more > 0 && (
        <span className="text-muted-foreground">
          {" "}
          {t("dash.and_more", { count: more })}
        </span>
      )}
    </span>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="border-y border-dashed py-4 text-center text-sm text-muted-foreground">
      {children}
    </p>
  )
}

/** A small status label without a filled background. */
export function Tag({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "warn" | "bad" | "good"
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border px-1.5 py-0.5 text-xs whitespace-nowrap",
        tone === "neutral" && "text-muted-foreground",
        tone === "warn" &&
          "border-amber-500/40 text-amber-700 dark:text-amber-400",
        tone === "bad" && "border-destructive/40 text-destructive",
        tone === "good" &&
          "border-emerald-600/40 text-emerald-700 dark:text-emerald-400"
      )}
    >
      {children}
    </span>
  )
}
