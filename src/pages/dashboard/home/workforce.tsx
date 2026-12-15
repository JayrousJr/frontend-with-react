import { useTranslation } from "react-i18next"
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ROUTES } from "@/routes/routeConstants"
import type { Breakdown, Workforce } from "@/services/dashboard"

import { Change, Empty, Figure, Figures, Section, Sub } from "./parts"
import { monthLabel, num } from "./format"

/** Count, share of the total and change since the previous period. */
export function BreakdownTable({
  rows,
  label,
  name = (r) => r.name,
  previousLabel,
}: {
  rows: Breakdown[]
  label: string
  name?: (row: Breakdown) => string
  previousLabel: string
}) {
  const { t } = useTranslation()
  const total = rows.reduce((sum, r) => sum + r.count, 0)
  if (rows.length === 0) return <Empty>{t("dash.nobody")}</Empty>
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{label}</TableHead>
          <TableHead className="text-right">{t("dash.cols.people")}</TableHead>
          <TableHead className="text-right">{t("dash.cols.share")}</TableHead>
          <TableHead className="text-right">{previousLabel}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={`${r.key}-${r.name}`}>
            <TableCell className="whitespace-normal">
              {name(r) || (
                <span className="text-muted-foreground">
                  {t("dash.unassigned")}
                </span>
              )}
            </TableCell>
            <TableCell className="text-right tabular-nums">{r.count}</TableCell>
            <TableCell className="text-right text-muted-foreground tabular-nums">
              {total ? `${Math.round((r.count * 100) / total)}%` : "—"}
            </TableCell>
            <TableCell className="text-right">
              <Change now={r.count} before={r.previous} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function WorkforceSection({
  data,
  previousPeriod,
}: {
  data: Workforce
  previousPeriod: string
}) {
  const { t, i18n } = useTranslation()
  const prev = monthLabel(previousPeriod, i18n.language, true)
  const vs = t("dash.vs", { period: prev })
  const chartConfig = {
    headcount: {
      label: t("dash.workforce.headcount"),
      color: "var(--chart-1)",
    },
  } satisfies ChartConfig
  const chartData = data.trend.map((p) => ({
    month: monthLabel(p.period, i18n.language, true),
    headcount: num(p.value),
  }))
  const first = chartData[0]?.headcount ?? 0
  const last = chartData[chartData.length - 1]?.headcount ?? 0
  const growth = first ? ((last - first) * 100) / first : 0

  return (
    <Section
      id="workforce"
      title={t("dash.workforce.title")}
      description={t("dash.workforce.text")}
    >
      <Figures>
        <Figure
          label={t("dash.workforce.headcount")}
          value={data.headcount}
          to={ROUTES.EMPLOYEES}
          note={
            <Change
              now={data.headcount}
              before={data.headcountPrevious}
              label={vs}
            />
          }
        />
        <Figure
          label={t("dash.workforce.joiners")}
          value={data.joiners}
          to={ROUTES.EMPLOYEES}
          note={
            <Change
              now={data.joiners}
              before={data.joinersPrevious}
              label={vs}
            />
          }
        />
        <Figure
          label={t("dash.workforce.leavers")}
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
          label={t("dash.workforce.on_leave")}
          value={data.onLeave}
          to={ROUTES.LEAVE_CALENDAR}
          note={
            <span className="text-muted-foreground">
              {data.headcount
                ? t("dash.share_of_staff", {
                    share: Math.round((data.onLeave * 100) / data.headcount),
                  })
                : "—"}
            </span>
          }
        />
        <Figure
          label={t("dash.workforce.on_probation")}
          value={data.onProbation}
          to={ROUTES.EMPLOYEE_DUE}
        />
      </Figures>

      <div className="grid gap-8 xl:grid-cols-5">
        <div className="xl:col-span-2">
          <Sub
            title={t("dash.workforce.trend")}
            aside={
              <span className="text-muted-foreground">
                {t("dash.workforce.growth", {
                  change: `${growth >= 0 ? "+" : "−"}${Math.abs(growth).toFixed(1)}%`,
                })}
              </span>
            }
          >
            <div>
              <ChartContainer
                config={chartConfig}
                className="aspect-auto h-56 w-full"
              >
                <LineChart
                  accessibilityLayer
                  data={chartData}
                  margin={{ left: 0, right: 12, top: 8 }}
                >
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    width={32}
                  />
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent />}
                  />
                  <Line
                    dataKey="headcount"
                    type="monotone"
                    stroke="var(--color-headcount)"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ChartContainer>
            </div>
          </Sub>
        </div>
        <div className="grid gap-8 md:grid-cols-2 xl:col-span-3">
          <Sub title={t("dash.workforce.by_unit")}>
            <BreakdownTable
              rows={data.byUnit}
              label={t("dash.cols.unit")}
              previousLabel={vs}
            />
          </Sub>
          <div className="space-y-8">
            <Sub title={t("dash.workforce.by_type")}>
              <BreakdownTable
                rows={data.byType}
                label={t("dash.cols.type")}
                name={(r) => (r.key ? t(`employees.values.${r.key}`) : "")}
                previousLabel={vs}
              />
            </Sub>
            <Sub title={t("dash.workforce.by_location")}>
              <BreakdownTable
                rows={data.byLocation}
                label={t("dash.cols.location")}
                previousLabel={vs}
              />
            </Sub>
          </div>
        </div>
      </div>
    </Section>
  )
}
