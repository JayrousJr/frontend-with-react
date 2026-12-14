import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"

import { DATE_PATTERN, refLabel, type Ref } from "@/components/form/refs"
import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCalendarDate, formatDateTime } from "@/lib/format"

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "CLOSE"
  | "REOPEN"
  | "DELETE"
  | "MOVE"
  | "SEPARATE"
  | "REHIRE"

export type AuditLog = {
  action: AuditAction
  /** `{ field: [before, after] }` */
  changes: Record<string, [unknown, unknown]>
  actorUniqueId: string | null
  actorName: string | null
  createdAt: string
}

/** Where field names and enum values are looked up, in order. */
const FIELD_KEYS = (field: string) => [
  `organisation.history.fields.${field}`,
  `employees.fields.${field}`,
]

/** Formats one field's value; returns undefined to fall back to the default. */
export type HistoryFormatter = (
  field: string,
  value: unknown
) => string | undefined

/** Internal keys the server records but people have no use for. */
const HIDDEN_FIELDS = new Set(["uniqueId", "id"])

/** A value from a change log entry, as text. */
function describeValue(
  field: string,
  value: unknown,
  t: TFunction,
  format?: HistoryFormatter
): string {
  if (value === null || value === undefined || value === "") return "—"
  const custom = format?.(field, value)
  if (custom !== undefined) return custom
  if (typeof value === "boolean")
    return value ? t("organisation.yes") : t("organisation.no")
  if (typeof value === "string" && DATE_PATTERN.test(value))
    return formatCalendarDate(value)
  if (typeof value === "string" && /^[A-Z][A-Z_]+$/.test(value))
    return t(`employees.values.${value}`, { defaultValue: value })
  if (typeof value === "object" && "name" in value)
    return refLabel(value as Ref)
  return String(value)
}

/** One line per changed field: "Field: before → after". */
function Changes({
  log,
  format,
}: {
  log: AuditLog
  format?: HistoryFormatter
}) {
  const { t } = useTranslation()
  const entries = Object.entries(log.changes).filter(
    ([field]) => !HIDDEN_FIELDS.has(field)
  )
  if (log.action === "DELETE" || entries.length === 0) return null
  return (
    <ul className="space-y-0.5">
      {entries.map(([field, [before, after]]) => {
        const label = t(FIELD_KEYS(field), { defaultValue: field })
        const same = JSON.stringify(before) === JSON.stringify(after)
        return (
          <li key={field}>
            <span className="font-medium">{label}:</span>{" "}
            <span className="text-muted-foreground">
              {same || log.action === "CREATE"
                ? describeValue(field, after, t, format)
                : `${describeValue(field, before, t, format)} → ${describeValue(field, after, t, format)}`}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** A record's change log as a table, newest first. */
export function HistoryTable({
  logs,
  format,
}: {
  logs: AuditLog[]
  format?: HistoryFormatter
}) {
  const { t } = useTranslation()
  if (logs.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        {t("organisation.history.empty")}
      </p>
    )
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-40">{t("history.when")}</TableHead>
          <TableHead className="w-28">{t("history.action")}</TableHead>
          <TableHead>{t("history.changes")}</TableHead>
          <TableHead className="w-36">{t("history.by")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {logs.map((log, i) => (
          <TableRow key={i} className="align-top">
            <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              {formatDateTime(log.createdAt)}
            </TableCell>
            <TableCell>
              <Badge
                variant={log.action === "DELETE" ? "destructive" : "secondary"}
              >
                {t(`organisation.history.actions.${log.action}`)}
              </Badge>
            </TableCell>
            <TableCell className="text-sm whitespace-normal">
              <Changes log={log} format={format} />
            </TableCell>
            <TableCell className="text-xs whitespace-normal text-muted-foreground">
              {log.actorName ?? t("organisation.history.system")}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/**
 * A record's change log as a timeline, newest first: one entry per change,
 * with the changed fields underneath. Used in the narrow side sheet, where a
 * table of four columns would be squeezed.
 */
export function HistoryList({
  logs,
  format,
}: {
  logs: AuditLog[]
  format?: HistoryFormatter
}) {
  const { t } = useTranslation()
  if (logs.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        {t("organisation.history.empty")}
      </p>
    )
  }
  return (
    <ol className="relative space-y-4 border-l pl-5">
      {logs.map((log, i) => (
        <li key={i} className="relative space-y-1.5">
          <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-background bg-muted-foreground" />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge
              variant={log.action === "DELETE" ? "destructive" : "secondary"}
            >
              {t(`organisation.history.actions.${log.action}`)}
            </Badge>
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatDateTime(log.createdAt)}
            </span>
            <span className="text-xs text-muted-foreground">
              · {log.actorName ?? t("organisation.history.system")}
            </span>
          </div>
          <div className="text-sm break-words">
            <Changes log={log} format={format} />
          </div>
        </li>
      ))}
    </ol>
  )
}

export function HistorySheet({
  title,
  logs,
  onClose,
}: {
  title: string
  logs: AuditLog[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-x-hidden overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{t("organisation.history.title")}</SheetTitle>
          <SheetDescription>{title}</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <HistoryList logs={logs} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
