import { useState } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCurrency, formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ActionItem, ActionKind } from "@/services/dashboard"

import { DueText, Empty, Owners, PriorityMark, Section } from "./parts"

type Group = "all" | "approvals" | "contracts" | "people" | "payroll"

const GROUP_OF: Record<ActionKind, Group> = {
  APPROVAL: "approvals",
  CONTRACT_EXPIRY: "contracts",
  PROBATION_REVIEW: "people",
  RETIREMENT: "people",
  LICENCE_EXPIRY: "people",
  SEPARATION: "people",
  PAY_RUN: "payroll",
  STATUTORY: "payroll",
}

const SHOWN = 12

/** Not built yet, so the dashboard says so instead of showing zeros. */
const NOT_TRACKED = ["recruitment", "performance", "discipline"] as const

/**
 * Everything waiting on a decision, most urgent first. Each row says why it
 * matters, by when, who is responsible and where to act.
 */
export function ActionsSection({ items }: { items: ActionItem[] }) {
  const { t } = useTranslation()
  const [group, setGroup] = useState<Group>("all")
  const [mine, setMine] = useState(false)
  const [expanded, setExpanded] = useState(false)

  const counts = items.reduce(
    (acc, item) => {
      acc[GROUP_OF[item.kind]] += 1
      return acc
    },
    { all: items.length, approvals: 0, contracts: 0, people: 0, payroll: 0 }
  )
  const high = items.filter((i) => i.priority === "HIGH").length
  const overdue = items.filter((i) => (i.daysLeft ?? 0) < 0).length
  const shown = items.filter(
    (i) => (group === "all" || GROUP_OF[i.kind] === group) && (!mine || i.mine)
  )
  const visible = expanded ? shown : shown.slice(0, SHOWN)

  function what(item: ActionItem): string {
    switch (item.kind) {
      case "APPROVAL":
        return t("dash.actions.approval", {
          process: t(`approvals.processes.${item.process}`),
        })
      case "PAY_RUN":
        return item.detail === "NOT_STARTED"
          ? t("dash.actions.pay_run_not_started", { period: item.reference })
          : t("dash.actions.pay_run", {
              status: t(`payroll.runs.statuses.${item.detail}`),
            })
      case "STATUTORY":
        return t("dash.actions.statutory", { name: item.reference })
      default:
        return t(`dash.actions.${item.kind}`)
    }
  }

  function about(item: ActionItem): string | null {
    switch (item.kind) {
      case "APPROVAL":
        return item.detail
          ? t("dash.actions.at_step", { step: item.detail })
          : null
      case "PAY_RUN":
        return item.detail === "NOT_STARTED" ? null : item.reference
      case "STATUTORY":
        return [item.detail, item.amount && formatCurrency(item.amount)]
          .filter(Boolean)
          .join(" · ")
      default:
        return [item.reference, item.detail].filter(Boolean).join(" · ") || null
    }
  }

  return (
    <Section
      id="actions"
      title={t("dash.actions.title")}
      description={
        items.length === 0
          ? t("dash.actions.none")
          : t("dash.actions.summary", {
              count: items.length,
              high,
              overdue,
            })
      }
      aside={
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={mine} onCheckedChange={setMine} />
          {t("dash.actions.mine_only")}
        </label>
      }
    >
      {items.length > 0 && (
        <div>
          <div
            role="tablist"
            aria-label={t("dash.actions.title")}
            className="mb-2 flex flex-wrap gap-1"
          >
            {(["all", "approvals", "contracts", "people", "payroll"] as const)
              .filter((g) => g === "all" || counts[g] > 0)
              .map((g) => (
                <button
                  key={g}
                  role="tab"
                  aria-selected={group === g}
                  onClick={() => setGroup(g)}
                  className={cn(
                    "rounded-sm px-2.5 py-1 text-sm",
                    group === g
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  {t(`dash.groups.${g}`)}{" "}
                  <span className="tabular-nums opacity-70">{counts[g]}</span>
                </button>
              ))}
          </div>
          {shown.length === 0 ? (
            <Empty>{t("dash.actions.none_here")}</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-28">
                    {t("dash.cols.priority")}
                  </TableHead>
                  <TableHead>{t("dash.cols.what")}</TableHead>
                  <TableHead>{t("dash.cols.concerns")}</TableHead>
                  <TableHead className="w-44">{t("dash.cols.due")}</TableHead>
                  <TableHead>{t("dash.cols.responsible")}</TableHead>
                  <TableHead className="w-16" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((item, i) => (
                  <TableRow key={`${item.kind}-${item.link}-${i}`}>
                    <TableCell>
                      <PriorityMark priority={item.priority} />
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="font-medium">{what(item)}</div>
                      {about(item) && (
                        <div className="text-xs text-muted-foreground">
                          {about(item)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {item.subject ?? "—"}
                    </TableCell>
                    <TableCell>
                      {item.dueDate ? (
                        <>
                          <div className="tabular-nums">
                            {formatDate(item.dueDate)}
                          </div>
                          <div className="text-xs">
                            <DueText days={item.daysLeft} />
                          </div>
                        </>
                      ) : item.waitingDays !== null ? (
                        <span className="text-muted-foreground">
                          {t("dash.waiting", { count: item.waitingDays })}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <Owners names={item.owners} total={item.ownerCount} />
                      {item.mine && (
                        <span className="ml-1 text-xs text-primary">
                          {t("dash.you")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {item.link && (
                        <Link
                          to={item.link}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          {t("dash.open")}
                        </Link>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {shown.length > SHOWN && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-1"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded
                ? t("dash.show_fewer")
                : t("dash.show_all", { count: shown.length })}
            </Button>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {t("dash.not_tracked", {
          list: NOT_TRACKED.map((k) => t(`dash.modules.${k}`)).join(", "),
        })}
      </p>
    </Section>
  )
}
