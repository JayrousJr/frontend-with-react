import { useTranslation } from "react-i18next"

import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate } from "@/lib/format"
import { ROUTES } from "@/routes/routeConstants"
import type { Establishment } from "@/services/dashboard"

import { Empty, Figure, Figures, Section, Sub, Tag } from "./parts"

const rate = (vacant: number, approved: number) =>
  approved ? (vacant * 100) / approved : 0

/**
 * Approved against filled positions, per unit, with the gaps that matter
 * most: vacant unit heads and long vacancies.
 */
export function EstablishmentSection({ data }: { data: Establishment }) {
  const { t } = useTranslation()
  const overall = rate(data.vacant, data.approved)
  const org = ROUTES.ORGANISATION

  return (
    <Section
      id="establishment"
      title={t("dash.establishment.title")}
      description={t("dash.establishment.text")}
    >
      <Figures>
        <Figure
          label={t("dash.establishment.approved")}
          value={data.approved}
          to={org}
        />
        <Figure
          label={t("dash.establishment.filled")}
          value={data.filled}
          to={org}
        />
        <Figure
          label={t("dash.establishment.vacant")}
          value={data.vacant}
          to={org}
        />
        <Figure
          label={t("dash.establishment.rate")}
          value={`${overall.toFixed(1)}%`}
          to={org}
        />
        <Figure
          label={t("dash.establishment.critical")}
          value={data.gaps.length}
          to={org}
        />
      </Figures>
      {data.rows.length === 0 ? (
        <Empty>{t("dash.establishment.none")}</Empty>
      ) : (
        <div className="grid gap-8 xl:grid-cols-5">
          <div className="xl:col-span-3">
            <Sub title={t("dash.establishment.by_unit")}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("dash.cols.unit")}</TableHead>
                    <TableHead className="text-right">
                      {t("dash.establishment.approved")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("dash.establishment.filled")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("dash.establishment.vacant")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("dash.establishment.rate")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("dash.establishment.longest")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.rows.map((r) => {
                    const share = rate(r.vacant, r.approved)
                    return (
                      <TableRow key={r.unitUniqueId ?? r.unit}>
                        <TableCell className="whitespace-normal">
                          {r.unit || t("dash.unassigned")}
                          {r.over > 0 && (
                            <span className="ml-2">
                              <Tag tone="warn">
                                {t("dash.establishment.over", {
                                  count: r.over,
                                })}
                              </Tag>
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {r.approved}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {r.filled}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {r.vacant}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="ml-auto flex w-28 items-center justify-end gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                              <div
                                className={
                                  share >= 25
                                    ? "h-full bg-destructive/70"
                                    : "h-full bg-foreground/40"
                                }
                                style={{ width: `${Math.min(share, 100)}%` }}
                              />
                            </div>
                            <span className="w-11 tabular-nums">
                              {share.toFixed(0)}%
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">
                          {r.longestVacancyDays !== null
                            ? t("dash.days", { count: r.longestVacancyDays })
                            : "—"}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell>{t("dash.total")}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {data.approved}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {data.filled}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {data.vacant}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {overall.toFixed(0)}%
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              </Table>
            </Sub>
          </div>
          <div className="xl:col-span-2">
            <Sub title={t("dash.establishment.gaps")}>
              {data.gaps.length === 0 ? (
                <Empty>{t("dash.establishment.no_gaps")}</Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("dash.cols.position")}</TableHead>
                      <TableHead className="text-right">
                        {t("dash.establishment.vacant")}
                      </TableHead>
                      <TableHead>{t("dash.establishment.since")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.gaps.map((g) => (
                      <TableRow key={g.positionUniqueId}>
                        <TableCell className="whitespace-normal">
                          <div className="font-medium">
                            {g.position}
                            {g.unitHead && (
                              <span className="ml-2">
                                <Tag tone="bad">
                                  {t("dash.establishment.unit_head")}
                                </Tag>
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {g.unit}
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {g.vacant}
                        </TableCell>
                        <TableCell>
                          {g.vacantSince ? formatDate(g.vacantSince) : "—"}
                          {g.vacantDays !== null && (
                            <div className="text-xs text-muted-foreground">
                              {t("dash.days", { count: g.vacantDays })}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Sub>
          </div>
        </div>
      )}
    </Section>
  )
}
