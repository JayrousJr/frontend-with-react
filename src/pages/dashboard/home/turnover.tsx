import { useTranslation } from "react-i18next"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ROUTES } from "@/routes/routeConstants"
import type { Turnover } from "@/services/dashboard"

import { Change, Empty, Figure, Figures, Section, Sub } from "./parts"
import { num } from "./format"

/** Leavers over the last 12 months, why they left and where from. */
export function TurnoverSection({ data }: { data: Turnover }) {
  const { t } = useTranslation()
  const rate = num(data.rate)
  const before = num(data.ratePrevious)
  const vs = t("dash.turnover.vs_year")
  return (
    <Section
      id="turnover"
      title={t("dash.turnover.title")}
      description={t("dash.turnover.text")}
    >
      <Figures>
        <Figure
          label={t("dash.turnover.rate")}
          value={`${rate.toFixed(1)}%`}
          to={ROUTES.EXITS}
          note={
            <Change
              now={rate}
              before={before}
              goodWhen="down"
              format={(n) => `${n.toFixed(1)} pts`}
              label={vs}
            />
          }
        />
        <Figure
          label={t("dash.turnover.leavers")}
          value={data.leavers}
          to={ROUTES.EXITS}
          note={
            <Change
              now={data.leavers}
              before={data.leaversPrevious}
              goodWhen="down"
              label={vs}
            />
          }
        />
        <Figure
          label={t("dash.turnover.voluntary")}
          value={data.voluntary}
          to={ROUTES.EXITS}
        />
        <Figure
          label={t("dash.turnover.involuntary")}
          value={data.involuntary}
          to={ROUTES.EXITS}
        />
        <Figure
          label={t("dash.turnover.service")}
          value={t("dash.years", { count: num(data.averageServiceYears) })}
          note={
            data.leavers > 0 ? (
              <span className="text-muted-foreground">
                {t("dash.turnover.leavers_service", {
                  count: num(data.leaversServiceYears),
                })}
              </span>
            ) : undefined
          }
        />
      </Figures>
      {data.leavers === 0 ? (
        <Empty>{t("dash.turnover.none")}</Empty>
      ) : (
        <div className="grid gap-8 lg:grid-cols-2">
          <Sub title={t("dash.turnover.reasons")}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("dash.turnover.reason")}</TableHead>
                  <TableHead className="text-right">
                    {t("dash.cols.people")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dash.cols.share")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.reasons.map((r) => (
                  <TableRow key={r.key}>
                    <TableCell>
                      {t(`employees.values.${r.key}`, { defaultValue: r.key })}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.count}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {Math.round((r.count * 100) / data.leavers)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Sub>
          <Sub title={t("dash.turnover.by_unit")}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("dash.cols.unit")}</TableHead>
                  <TableHead className="text-right">
                    {t("dash.turnover.leavers")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("dash.turnover.staff_now")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.byUnit.map((u) => (
                  <TableRow key={`${u.key}-${u.name}`}>
                    <TableCell>{u.name || t("dash.unassigned")}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {u.count}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {u.previous}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Sub>
        </div>
      )}
    </Section>
  )
}
