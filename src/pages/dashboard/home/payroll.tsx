import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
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
import {
  formatCurrency,
  formatCurrencyCompact,
  formatDateTime,
} from "@/lib/format"
import { cn } from "@/lib/utils"
import { ROUTES } from "@/routes/routeConstants"
import type { PayrollOverview } from "@/services/dashboard"

import { Empty, Section, Sub, Tag } from "./parts"
import { monthLabel, num } from "./format"

/** A change of this many percent or more is called out. */
const SIGNIFICANT = 5

const pct = (now: number, before: number) =>
  before ? ((now - before) * 100) / before : 0

function Delta({ now, before }: { now: number; before: number }) {
  const diff = now - before
  if (!before && !now) return <span className="text-muted-foreground">—</span>
  const p = pct(now, before)
  return (
    <span
      className={cn(
        "tabular-nums",
        Math.abs(p) >= SIGNIFICANT
          ? "font-medium text-foreground"
          : "text-muted-foreground"
      )}
    >
      {diff >= 0 ? "+" : "−"}
      {formatCurrency(Math.abs(diff))}
      {before ? ` (${p >= 0 ? "+" : "−"}${Math.abs(p).toFixed(1)}%)` : ""}
    </span>
  )
}

/** Why gross pay moved, in sentences, so nobody has to read it off a chart. */
function Explanation({ data, prev }: { data: PayrollOverview; prev: string }) {
  const { t } = useTranslation()
  const now = num(data.current.gross)
  const before = num(data.previous.gross)
  const d = data.drivers
  if (!data.current.runNumber)
    return <p className="text-sm">{t("dash.payroll.no_run")}</p>
  if (!data.previous.runNumber) {
    return (
      <p className="text-sm">
        {t("dash.payroll.no_previous", { period: prev })}
      </p>
    )
  }
  const change = now - before
  const p = pct(now, before)
  const continuing = num(d.continuingChange)
  const reasons = [
    d.joined > 0 &&
      t("dash.payroll.because_joined", {
        count: d.joined,
        amount: formatCurrency(d.joinedGross),
      }),
    d.left > 0 &&
      t("dash.payroll.because_left", {
        count: d.left,
        amount: formatCurrency(d.leftGross),
      }),
    continuing !== 0 &&
      t("dash.payroll.because_continuing", {
        sign: continuing > 0 ? "+" : "−",
        amount: formatCurrency(Math.abs(continuing)),
      }),
  ].filter(Boolean) as string[]
  return (
    <div className="space-y-2 text-sm">
      <p>
        {change === 0
          ? t("dash.payroll.unchanged", { period: prev })
          : t(change > 0 ? "dash.payroll.rose" : "dash.payroll.fell", {
              amount: formatCurrency(Math.abs(change)),
              percent: Math.abs(p).toFixed(1),
              period: prev,
            })}{" "}
        {Math.abs(p) >= SIGNIFICANT && (
          <Tag tone="warn">{t("dash.payroll.significant")}</Tag>
        )}
      </p>
      {reasons.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          {reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function PayrollSection({
  data,
  period,
  previousPeriod,
}: {
  data: PayrollOverview
  period: string
  previousPeriod: string
}) {
  const { t, i18n } = useTranslation()
  const cur = monthLabel(period, i18n.language, true)
  const prev = monthLabel(previousPeriod, i18n.language, true)
  const c = data.current
  const p = data.previous
  const runLink = c.runUniqueId
    ? ROUTES.PAY_RUN_DETAILS.replace(":uniqueId", c.runUniqueId)
    : ROUTES.PAY_RUNS

  const measures: [string, number, number][] = [
    [t("dash.payroll.gross"), num(c.gross), num(p.gross)],
    [t("dash.payroll.deductions"), num(c.deductions), num(p.deductions)],
    [t("dash.payroll.net"), num(c.net), num(p.net)],
    [
      t("dash.payroll.employer"),
      num(c.employerContributions),
      num(p.employerContributions),
    ],
    [t("dash.payroll.cost"), num(c.employerCost), num(p.employerCost)],
  ]

  const chartConfig = {
    gross: { label: t("dash.payroll.gross"), color: "var(--chart-2)" },
    net: { label: t("dash.payroll.net"), color: "var(--chart-1)" },
  } satisfies ChartConfig
  const chartData = data.grossTrend.map((g, i) => ({
    month: monthLabel(g.period, i18n.language, true),
    gross: num(g.value),
    net: num(data.netTrend[i]?.value),
  }))

  return (
    <Section
      id="payroll"
      title={t("dash.payroll.title")}
      description={
        c.runNumber ? (
          <>
            <Link to={runLink} className="text-primary hover:underline">
              {c.runNumber}
            </Link>{" "}
            · {t(`payroll.runs.statuses.${c.status}`)}
            {c.calculatedAt &&
              ` · ${t("dash.payroll.calculated", { when: formatDateTime(c.calculatedAt) })}`}
          </>
        ) : (
          t("dash.payroll.no_run")
        )
      }
    >
      <div className="grid gap-8 xl:grid-cols-5">
        <div className="space-y-6 xl:col-span-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead />
                <TableHead className="text-right">{cur}</TableHead>
                <TableHead className="text-right">{prev}</TableHead>
                <TableHead className="text-right">
                  {t("dash.cols.change")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>{t("dash.payroll.headcount")}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {c.headcount}
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums">
                  {p.headcount}
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums">
                  {c.headcount - p.headcount >= 0 ? "+" : "−"}
                  {Math.abs(c.headcount - p.headcount)}
                </TableCell>
              </TableRow>
              {measures.map(([label, now, before]) => (
                <TableRow key={label}>
                  <TableCell>{label}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    <Link to={runLink} className="hover:underline">
                      {formatCurrency(now)}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {formatCurrency(before)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Delta now={now} before={before} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Sub title={t("dash.payroll.why")}>
            <Explanation data={data} prev={prev} />
            {data.drivers.largest.length > 0 && (
              <Table className="mt-3">
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("dash.payroll.largest")}</TableHead>
                    <TableHead className="text-right">{prev}</TableHead>
                    <TableHead className="text-right">{cur}</TableHead>
                    <TableHead className="text-right">
                      {t("dash.cols.change")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.drivers.largest.map((l) => (
                    <TableRow key={l.employeeUniqueId}>
                      <TableCell>
                        <Link
                          to={`/employees/${l.employeeUniqueId}`}
                          className="hover:underline"
                        >
                          {l.employee}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">
                        {formatCurrency(l.previous)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCurrency(l.current)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Delta now={num(l.current)} before={num(l.previous)} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Sub>
        </div>
        <div className="space-y-6 xl:col-span-2">
          <Sub title={t("dash.payroll.trend")}>
            <ChartContainer
              config={chartConfig}
              className="aspect-auto h-56 w-full"
            >
              <BarChart
                accessibilityLayer
                data={chartData}
                margin={{ left: 0, right: 4, top: 8 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="month"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v: number) => formatCurrencyCompact(v)}
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="dashed" />}
                />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="gross" fill="var(--color-gross)" radius={2} />
                <Bar dataKey="net" fill="var(--color-net)" radius={2} />
              </BarChart>
            </ChartContainer>
          </Sub>
          <Sub title={t("dash.payroll.exceptions")}>
            {data.exceptions.length === 0 ? (
              <Empty>
                {c.runNumber
                  ? t("dash.payroll.no_exceptions")
                  : t("dash.payroll.no_run")}
              </Empty>
            ) : (
              <ul className="divide-y border-y text-sm">
                {data.exceptions.map((e) => (
                  <li
                    key={e.key}
                    className="flex items-center justify-between py-2"
                  >
                    <span>
                      {t(`dash.payroll.warning_codes.${e.key}`, {
                        defaultValue: e.key,
                      })}
                    </span>
                    <Link to={runLink} className="tabular-nums hover:underline">
                      {e.count}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Sub>
        </div>
      </div>

      {data.lines.length > 0 && (
        <Sub title={t("dash.payroll.components")}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("dash.cols.component")}</TableHead>
                <TableHead>{t("dash.cols.kind")}</TableHead>
                <TableHead className="text-right">{cur}</TableHead>
                <TableHead className="text-right">{prev}</TableHead>
                <TableHead className="text-right">
                  {t("dash.cols.change")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.lines.map((l) => (
                <TableRow key={`${l.section}-${l.name}`}>
                  <TableCell>
                    {l.name}
                    {l.statutory && (
                      <span className="ml-2">
                        <Tag>{t("dash.payroll.statutory")}</Tag>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {t(`dash.payroll.sections.${l.section}`)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCurrency(l.amount)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {formatCurrency(l.previous)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Delta now={num(l.amount)} before={num(l.previous)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Sub>
      )}

      {data.controls.length > 0 && (
        <Sub title={t("dash.payroll.controls")}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("dash.cols.run")}</TableHead>
                <TableHead>{t("dash.cols.status")}</TableHead>
                <TableHead>{t("dash.payroll.calculated_by")}</TableHead>
                <TableHead>{t("dash.payroll.approved_by")}</TableHead>
                <TableHead>{t("dash.payroll.posted_by")}</TableHead>
                <TableHead>{t("dash.payroll.paid_by")}</TableHead>
                <TableHead>{t("dash.payroll.check")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.controls.map((r) => (
                <TableRow key={r.runUniqueId}>
                  <TableCell>
                    <Link
                      to={ROUTES.PAY_RUN_DETAILS.replace(
                        ":uniqueId",
                        r.runUniqueId
                      )}
                      className="hover:underline"
                    >
                      {r.runNumber}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {t(`payroll.runs.statuses.${r.status}`)}
                  </TableCell>
                  <TableCell>{r.calculatedBy ?? "—"}</TableCell>
                  <TableCell className="whitespace-normal">
                    {r.approvedBy.length ? r.approvedBy.join(", ") : "—"}
                  </TableCell>
                  <TableCell>{r.postedBy ?? "—"}</TableCell>
                  <TableCell>{r.paidBy ?? "—"}</TableCell>
                  <TableCell>
                    {r.samePerson ? (
                      <Tag tone="bad">{t("dash.payroll.same_person")}</Tag>
                    ) : r.warnings > 0 ? (
                      <Tag tone="warn">
                        {t("dash.payroll.run_warnings", { count: r.warnings })}
                      </Tag>
                    ) : (
                      <Tag tone="good">{t("dash.payroll.duties_separate")}</Tag>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Sub>
      )}
    </Section>
  )
}
