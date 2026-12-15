import { useState } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ROUTES } from "@/routes/routeConstants"
import type { DatedPerson, Lifecycle } from "@/services/dashboard"

import { DueText, Empty, Figure, Figures, Section, Sub } from "./parts"

type Kind = "contract" | "probation" | "retirement" | "licence" | "separation"
type Event = DatedPerson & { kind: Kind }

const MARK: Record<Kind, string> = {
  contract: "bg-foreground",
  probation: "bg-primary",
  retirement: "bg-muted-foreground",
  licence: "bg-amber-500",
  separation: "bg-destructive",
}

const HORIZON = 90
const SHOWN = 10

/**
 * The next 90 days on one line, so clusters of contract ends or probation
 * reviews stand out, with the dated list underneath.
 */
function Timeline({ events }: { events: Event[] }) {
  const { t } = useTranslation()
  const spread = events.filter((e) => e.daysLeft <= HORIZON)
  const overdue = spread.filter((e) => e.daysLeft < 0).length
  return (
    <div className="pt-6 pb-8">
      <div className="relative mx-3 h-px bg-border">
        {[0, 30, 60, 90].map((d) => (
          <div
            key={d}
            className="absolute -top-1.5 h-3 w-px bg-border"
            style={{ left: `${(d / HORIZON) * 100}%` }}
          >
            <span className="absolute top-4 -translate-x-1/2 text-xs whitespace-nowrap text-muted-foreground">
              {d === 0 ? t("dash.today") : t("dash.days_short", { count: d })}
            </span>
          </div>
        ))}
        {spread.map((e, i) => (
          <Link
            key={`${e.kind}-${e.link}-${i}`}
            to={e.link}
            title={`${t(`dash.lifecycle.kinds.${e.kind}`)}: ${e.employee}, ${formatDate(e.date)}`}
            className={cn(
              "absolute -top-1 size-2 -translate-x-1/2 rounded-full ring-2 ring-background",
              MARK[e.kind]
            )}
            style={{
              left: `${(Math.max(e.daysLeft, 0) / HORIZON) * 100}%`,
              top: -4 - (i % 3) * 6,
            }}
          />
        ))}
      </div>
      {overdue > 0 && (
        <p className="mt-8 text-xs text-destructive">
          {t("dash.lifecycle.overdue_count", { count: overdue })}
        </p>
      )}
    </div>
  )
}

export function LifecycleSection({ data }: { data: Lifecycle }) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const events: Event[] = [
    ...data.contracts.map((e) => ({ ...e, kind: "contract" as const })),
    ...data.probations.map((e) => ({ ...e, kind: "probation" as const })),
    ...data.retirements.map((e) => ({ ...e, kind: "retirement" as const })),
    ...data.licences.map((e) => ({ ...e, kind: "licence" as const })),
    ...data.separations.map((e) => ({ ...e, kind: "separation" as const })),
  ].sort((a, b) => a.daysLeft - b.daysLeft)
  const within = (max: number, min = -Infinity) =>
    data.contracts.filter((c) => c.daysLeft <= max && c.daysLeft > min).length
  const visible = all ? events : events.slice(0, SHOWN)
  const incompleteTotal = data.incomplete.reduce((s, i) => s + i.count, 0)

  return (
    <Section
      id="lifecycle"
      title={t("dash.lifecycle.title")}
      description={t("dash.lifecycle.text")}
    >
      <Figures>
        <Figure
          label={t("dash.lifecycle.contracts_30")}
          value={within(30)}
          to={ROUTES.CONTRACTS}
        />
        <Figure
          label={t("dash.lifecycle.contracts_60")}
          value={within(60, 30)}
          to={ROUTES.CONTRACTS}
        />
        <Figure
          label={t("dash.lifecycle.contracts_90")}
          value={within(90, 60)}
          to={ROUTES.CONTRACTS}
        />
        <Figure
          label={t("dash.lifecycle.probations")}
          value={data.probations.length}
          to={ROUTES.EMPLOYEE_DUE}
        />
        <Figure
          label={t("dash.lifecycle.onboarding")}
          value={data.onboarding}
          to={ROUTES.CONTRACTS}
        />
        <Figure
          label={t("dash.lifecycle.separations")}
          value={data.separations.length}
          to={ROUTES.EXITS}
        />
      </Figures>

      <div className="grid gap-8 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Sub title={t("dash.lifecycle.timeline")}>
            {events.length === 0 ? (
              <Empty>{t("dash.lifecycle.none")}</Empty>
            ) : (
              <>
                <Timeline events={events} />
                <div className="mb-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
                  {(Object.keys(MARK) as Kind[]).map((k) => (
                    <span key={k} className="inline-flex items-center gap-1.5">
                      <span className={cn("size-2 rounded-full", MARK[k])} />
                      {t(`dash.lifecycle.kinds.${k}`)}
                    </span>
                  ))}
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("dash.cols.date")}</TableHead>
                      <TableHead>{t("dash.cols.event")}</TableHead>
                      <TableHead>{t("dash.cols.employee")}</TableHead>
                      <TableHead>{t("dash.cols.unit")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((e, i) => (
                      <TableRow key={`${e.kind}-${e.link}-${i}`}>
                        <TableCell>
                          <div className="tabular-nums">
                            {formatDate(e.date)}
                          </div>
                          <div className="text-xs">
                            <DueText days={e.daysLeft} />
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className={cn(
                                "size-2 rounded-full",
                                MARK[e.kind]
                              )}
                            />
                            {t(`dash.lifecycle.kinds.${e.kind}`)}
                          </span>
                          {e.reference && e.kind !== "separation" && (
                            <div className="text-xs text-muted-foreground">
                              {e.reference}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Link to={e.link} className="hover:underline">
                            {e.employee}
                          </Link>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {e.unit ?? "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {events.length > SHOWN && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1"
                    onClick={() => setAll((v) => !v)}
                  >
                    {all
                      ? t("dash.show_fewer")
                      : t("dash.show_all", { count: events.length })}
                  </Button>
                )}
              </>
            )}
          </Sub>
        </div>
        <Sub title={t("dash.lifecycle.incomplete")}>
          {incompleteTotal === 0 ? (
            <Empty>{t("dash.lifecycle.complete")}</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("dash.lifecycle.missing")}</TableHead>
                  <TableHead className="text-right">
                    {t("dash.cols.people")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.incomplete.map((i) => (
                  <TableRow key={i.key}>
                    <TableCell>{t(`dash.lifecycle.fields.${i.key}`)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Link to={ROUTES.EMPLOYEES} className="hover:underline">
                        {i.count}
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Sub>
      </div>
    </Section>
  )
}
