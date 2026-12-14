import { useState } from "react"
import {
  Link,
  useLoaderData,
  useNavigate,
  useRevalidator,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  BanknoteIcon,
  CheckIcon,
  DownloadIcon,
  RefreshCwIcon,
  SendIcon,
  Undo2Icon,
  UndoIcon,
  BookCheckIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { ApprovalPanel } from "@/components/approval-panel"
import { useApproval } from "@/hooks/use-approval"
import { DetailTable } from "@/components/detail-table"
import { FormDialog } from "@/components/form/form-kit"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { formatCalendarDate, formatDateTime, todayIso } from "@/lib/format"
import { ROUTES } from "@/routes/routeConstants"
import { BASIC_CODE } from "@/services/payroll"
import {
  STEPS_NEEDING_NOTE,
  markPayRunPaid,
  recalculatePayRun,
  runPayRunStep,
  type JournalLine,
  type PayRunDetail,
  type PayRunStep,
  type StatutorySchedule,
} from "@/services/payruns"
import { employeePath } from "../employees/utils"
import { PayRunStatusBadge, PayWarnings } from "./shared"
import {
  amount,
  downloadCsv,
  payslipPath,
  usePeriodLabel,
  useWarningText,
} from "./utils"

const TABS = [
  "payslips",
  "components",
  "journal",
  "statutory",
  "bank",
  "history",
] as const
type Tab = (typeof TABS)[number]

const STEP_ICONS: Record<PayRunStep, React.ComponentType> = {
  submit: SendIcon,
  approve: CheckIcon,
  return: UndoIcon,
  post: BookCheckIcon,
  reverse: Undo2Icon,
  cancel: XIcon,
}

const PayRunDetailsPage = () => {
  const { t } = useTranslation()
  const loaded = useLoaderData() as PayRunDetail
  const approval = useApproval("PAY_RUN", loaded.uniqueId, loaded)
  // In review, the approval flow says who decides; runs submitted before
  // flows existed, and approved runs being sent back, use the permission.
  const reviewing = loaded.status === "UNDER_REVIEW"
  const decides = approval === null ? loaded.canApprove : !!approval?.canDecide
  const run = {
    ...loaded,
    canApprove: reviewing && decides,
    canReturn: reviewing
      ? approval === null
        ? loaded.canReturn
        : decides
      : loaded.canReturn,
  }
  const revalidator = useRevalidator()
  const [params, setParams] = useSearchParams()
  const [step, setStep] = useState<PayRunStep | null>(null)
  const [paying, setPaying] = useState(false)
  const [recalculating, setRecalculating] = useState(false)
  const periodLabel = usePeriodLabel()
  const tabParam = params.get("tab") as Tab | null
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : "payslips"
  const refresh = () => revalidator.revalidate()

  async function recalculate() {
    setRecalculating(true)
    try {
      toast.success(
        await recalculatePayRun(run.uniqueId).then((r) => r.message)
      )
      refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setRecalculating(false)
    }
  }

  const steps: [PayRunStep, boolean][] = [
    ["submit", run.canSubmit],
    ["approve", run.canApprove],
    ["post", run.canPost],
    ["return", run.canReturn],
    ["reverse", run.canReverse],
    ["cancel", run.canCancel],
  ]
  const primary: PayRunStep[] = ["submit", "approve", "post"]

  const summary: [string, string][] = [
    ["gross", run.gross],
    ["deductions", run.totalDeductions],
    ["net", run.net],
    ["employer", run.employerContributions],
    ["cost", run.employerCost],
  ]

  const details = [
    { label: t("payroll.runs.fields.run_number"), value: run.runNumber },
    {
      label: t("payroll.runs.fields.dates"),
      value: `${formatCalendarDate(run.periodStart)} – ${formatCalendarDate(run.periodEnd)}`,
    },
    {
      label: t("payroll.runs.fields.calculated"),
      value: by(run.calculatedAt, run.calculatedBy),
    },
    {
      label: t("payroll.runs.fields.submitted"),
      value: by(run.submittedAt, run.submittedBy),
      hidden: !run.submittedAt,
    },
    {
      label: t("payroll.runs.fields.approvals"),
      value: t("payroll.runs.approvals_of", {
        count: run.approvalCount,
        of: run.approvalsRequired,
      }),
      hidden: !run.submittedAt,
    },
    {
      label: t("payroll.runs.fields.posted"),
      value: by(run.postedAt, run.postedBy),
      hidden: !run.postedAt,
    },
    {
      label: t("payroll.runs.fields.paid"),
      value: run.paidOn
        ? `${formatCalendarDate(run.paidOn)} · ${run.paymentReference ?? ""}`
        : null,
      hidden: !run.paidOn,
    },
    {
      label: t("payroll.runs.fields.reversed"),
      value: by(run.reversedAt, run.reversedBy),
      hidden: !run.reversedAt,
    },
    {
      label: t("payroll.runs.fields.cancelled"),
      value: by(run.cancelledAt, run.cancelledBy),
      hidden: !run.cancelledAt,
    },
    {
      label: t("payroll.runs.fields.note"),
      value: run.note,
      hidden: !run.note,
    },
  ]

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" className="-ml-2" asChild>
        <Link to={ROUTES.PAY_RUNS}>
          <ArrowLeftIcon />
          {t("payroll.runs.back")}
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              {periodLabel(run.period)}
            </h1>
            <PayRunStatusBadge status={run.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {run.runNumber} ·{" "}
            {t("payroll.register.summary_text", {
              count: run.headcount,
              currency: run.currency,
            })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {run.canRecalculate && (
            <Button
              variant="outline"
              onClick={recalculate}
              disabled={recalculating}
            >
              <RefreshCwIcon className={recalculating ? "animate-spin" : ""} />
              {t("payroll.runs.recalculate")}
            </Button>
          )}
          {steps
            .filter(([, allowed]) => allowed)
            .map(([name]) => {
              const Icon = STEP_ICONS[name]
              return (
                <Button
                  key={name}
                  variant={
                    primary.includes(name)
                      ? "default"
                      : name === "reverse" || name === "cancel"
                        ? "outline"
                        : "secondary"
                  }
                  onClick={() => setStep(name)}
                >
                  <Icon />
                  {t(`payroll.runs.steps.${name}.action`)}
                </Button>
              )
            })}
          {run.canMarkPaid && (
            <Button onClick={() => setPaying(true)}>
              <BanknoteIcon />
              {t("payroll.runs.steps.paid.action")}
            </Button>
          )}
        </div>
      </div>

      {run.status === "CALCULATED" && (
        <p className="max-w-4xl text-sm text-muted-foreground">
          {t("payroll.runs.calculated_hint")}
        </p>
      )}

      <PayWarnings
        warnings={run.warnings}
        title={t("payroll.register.setup_warnings")}
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>{t("payroll.runs.totals")}</CardTitle>
            <CardDescription>
              {run.flaggedCount > 0
                ? t("payroll.register.with_warnings", {
                    count: run.flaggedCount,
                  })
                : t("payroll.runs.no_flags")}
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {summary.map(([key]) => (
                    <TableHead key={key} className="text-right">
                      {t(`payroll.register.totals.${key}`)}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="hover:bg-transparent">
                  {summary.map(([key, value]) => (
                    <TableCell
                      key={key}
                      className="text-right font-medium tabular-nums"
                    >
                      {amount(value)}
                    </TableCell>
                  ))}
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("payroll.runs.details")}</CardTitle>
          </CardHeader>
          <CardContent>
            <DetailTable rows={details} />
          </CardContent>
        </Card>
      </div>

      <ApprovalPanel approval={approval} />

      <Tabs
        value={tab}
        onValueChange={(next) => setParams({ tab: next }, { replace: true })}
      >
        <TabsList variant="line">
          {TABS.map((name) => (
            <TabsTrigger key={name} value={name}>
              {t(`payroll.runs.tabs.${name}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="payslips" className="pt-4">
          <PayslipsTable run={run} />
        </TabsContent>
        <TabsContent value="components" className="pt-4">
          <ComponentsTable run={run} />
        </TabsContent>
        <TabsContent value="journal" className="pt-4">
          <JournalTables run={run} />
        </TabsContent>
        <TabsContent value="statutory" className="space-y-6 pt-4">
          <StatutoryTables run={run} />
        </TabsContent>
        <TabsContent value="bank" className="pt-4">
          <BankTable run={run} />
        </TabsContent>
        <TabsContent value="history" className="pt-4">
          <HistoryTable run={run} />
        </TabsContent>
      </Tabs>

      {step && (
        <StepDialog
          run={run}
          step={step}
          onClose={() => setStep(null)}
          onDone={refresh}
        />
      )}
      {paying && (
        <PaidDialog
          run={run}
          onClose={() => setPaying(false)}
          onDone={refresh}
        />
      )}
    </div>
  )

  function by(at: string | null, who: string | null) {
    if (!at) return null
    return who ? `${formatDateTime(at)} · ${who}` : formatDateTime(at)
  }
}

function PayslipsTable({ run }: { run: PayRunDetail }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const warningText = useWarningText()
  const [search, setSearch] = useState("")
  const q = search.trim().toLowerCase()
  const rows = q
    ? run.payslips.filter(
        (p) =>
          p.employeeName.toLowerCase().includes(q) ||
          p.employeeNumber.toLowerCase().includes(q)
      )
    : run.payslips

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>{t("payroll.runs.tabs.payslips")}</CardTitle>
          <CardDescription>{t("payroll.runs.payslips_text")}</CardDescription>
        </div>
        <Input
          className="w-64"
          placeholder={t("payroll.runs.search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("payroll.register.employee")}</TableHead>
              <TableHead className="text-right">
                {t("payroll.register.totals.gross")}
              </TableHead>
              <TableHead className="text-right">
                {t("payroll.register.totals.deductions")}
              </TableHead>
              <TableHead className="text-right">
                {t("payroll.register.totals.net")}
              </TableHead>
              <TableHead className="text-right">
                {t("payroll.register.totals.cost")}
              </TableHead>
              <TableHead>{t("payroll.runs.fields.warnings")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-6 text-center text-muted-foreground"
                >
                  {t("payroll.register.empty")}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow
                  key={row.uniqueId}
                  className="cursor-pointer"
                  onClick={() => navigate(payslipPath(row.uniqueId))}
                >
                  <TableCell>
                    <Link
                      to={employeePath(row.employeeUniqueId)}
                      className="font-medium hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {row.employeeName}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {row.employeeNumber}
                      {row.positionTitle && ` · ${row.positionTitle}`}
                      {row.daysPaid < row.daysInPeriod &&
                        ` · ${t("payroll.register.days", {
                          days: row.daysPaid,
                          of: row.daysInPeriod,
                        })}`}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {amount(row.gross)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {amount(row.totalDeductions)}
                  </TableCell>
                  <TableCell
                    className={`text-right font-medium tabular-nums${Number(row.net) < 0 ? "text-destructive" : ""}`}
                  >
                    {amount(row.net)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {amount(row.employerCost)}
                  </TableCell>
                  <TableCell className="max-w-md min-w-48 whitespace-normal">
                    {row.warnings.length > 0 && (
                      <div className="flex items-start gap-1 text-xs text-amber-600">
                        <AlertTriangleIcon className="mt-0.5 size-3 shrink-0" />
                        <span>{row.warnings.map(warningText).join(" ")}</span>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function ComponentsTable({ run }: { run: PayRunDetail }) {
  const { t } = useTranslation()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("payroll.register.by_component")}</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("payroll.payslip.item")}</TableHead>
              <TableHead>{t("payroll.fields.kind")}</TableHead>
              <TableHead className="text-right">
                {t("payroll.register.count")}
              </TableHead>
              <TableHead className="text-right">
                {t("payroll.payslip.amount", { currency: run.currency })}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {run.components.map((c) => (
              <TableRow key={`${c.section}-${c.code}`}>
                <TableCell className="font-medium">
                  {c.code === BASIC_CODE ? t("payroll.payslip.basic") : c.name}
                </TableCell>
                <TableCell>{t(`payroll.sections.${c.section}`)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {c.count}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {amount(c.amount)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function JournalTables({ run }: { run: PayRunDetail }) {
  const { t } = useTranslation()
  if (run.journal.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("payroll.runs.tabs.journal")}</CardTitle>
          <CardDescription>{t("payroll.runs.journal_none")}</CardDescription>
        </CardHeader>
      </Card>
    )
  }
  const posted = run.journal.filter((l) => !l.isReversal)
  const reversal = run.journal.filter((l) => l.isReversal)
  return (
    <div className="space-y-6">
      <Journal
        title={t("payroll.runs.journal_posted")}
        lines={posted}
        run={run}
      />
      {reversal.length > 0 && (
        <Journal
          title={t("payroll.runs.journal_reversal")}
          lines={reversal}
          run={run}
        />
      )}
    </div>
  )
}

function Journal({
  title,
  lines,
  run,
}: {
  title: string
  lines: JournalLine[]
  run: PayRunDetail
}) {
  const { t } = useTranslation()
  const sum = (side: "debit" | "credit") =>
    lines.reduce((total, l) => total + Number(l[side]), 0)
  const description = (l: JournalLine) =>
    l.code === "NET"
      ? t("payroll.runs.net_pay")
      : l.code === BASIC_CODE
        ? t("payroll.payslip.basic")
        : l.description

  function download() {
    downloadCsv(
      `${run.runNumber}-journal${lines[0]?.isReversal ? "-reversal" : ""}.csv`,
      [
        t("payroll.runs.fields.account"),
        t("organisation.fields.code"),
        t("payroll.payslip.item"),
        t("payroll.runs.fields.debit"),
        t("payroll.runs.fields.credit"),
      ],
      lines.map((l) => [l.account, l.code, description(l), l.debit, l.credit])
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>{title}</CardTitle>
          <CardDescription>{t("payroll.runs.journal_text")}</CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={download}>
          <DownloadIcon />
          {t("payroll.runs.download_csv")}
        </Button>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("payroll.runs.fields.account")}</TableHead>
              <TableHead>{t("payroll.payslip.item")}</TableHead>
              <TableHead className="text-right">
                {t("payroll.runs.fields.debit")}
              </TableHead>
              <TableHead className="text-right">
                {t("payroll.runs.fields.credit")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((l) => (
              <TableRow key={`${l.isReversal}-${l.position}`}>
                <TableCell className="font-medium">{l.account}</TableCell>
                <TableCell>
                  {description(l)}
                  <span className="ml-2 text-xs text-muted-foreground">
                    {l.code}
                  </span>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {Number(l.debit) ? amount(l.debit) : ""}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {Number(l.credit) ? amount(l.credit) : ""}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2}>{t("payroll.payslip.total")}</TableCell>
              <TableCell className="text-right tabular-nums">
                {amount(sum("debit"))}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {amount(sum("credit"))}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  )
}

function StatutoryTables({ run }: { run: PayRunDetail }) {
  const { t } = useTranslation()
  if (run.statutorySchedules.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("payroll.runs.tabs.statutory")}</CardTitle>
          <CardDescription>{t("payroll.runs.statutory_none")}</CardDescription>
        </CardHeader>
      </Card>
    )
  }
  return (
    <>
      {run.statutorySchedules.map((s) => (
        <Schedule key={s.code} schedule={s} run={run} />
      ))}
    </>
  )
}

function Schedule({
  schedule: s,
  run,
}: {
  schedule: StatutorySchedule
  run: PayRunDetail
}) {
  const { t } = useTranslation()
  const hasEmployer = Number(s.employerTotal) !== 0
  const hasEmployee = Number(s.employeeTotal) !== 0
  const hasMembership = s.rows.some((r) => r.membershipNumber)
  const hasPension = s.rows.some((r) => r.pensionNumber)

  function download() {
    const header = [
      t("payroll.runs.fields.employee_number"),
      t("payroll.register.employee"),
      t("payroll.runs.fields.tin"),
      ...(hasPension ? [t("payroll.runs.fields.pension_number")] : []),
      ...(hasMembership ? [t("payroll.runs.fields.membership")] : []),
      t("payroll.payslip.base"),
      ...(hasEmployee ? [t("payroll.runs.fields.employee_share")] : []),
      ...(hasEmployer ? [t("payroll.runs.fields.employer_share")] : []),
    ]
    downloadCsv(
      `${run.runNumber}-${s.code}.csv`,
      header,
      s.rows.map((r) => [
        r.employeeNumber,
        r.employeeName,
        r.tin,
        ...(hasPension ? [r.pensionNumber] : []),
        ...(hasMembership ? [r.membershipNumber] : []),
        r.base,
        ...(hasEmployee ? [r.employeeAmount] : []),
        ...(hasEmployer ? [r.employerAmount] : []),
      ])
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>
            {s.name}
            {s.authority && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {s.authority}
              </span>
            )}
          </CardTitle>
          <CardDescription>
            {t("payroll.runs.statutory_total", {
              count: s.rows.length,
              total: amount(Number(s.employeeTotal) + Number(s.employerTotal)),
              currency: run.currency,
            })}
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={download}>
          <DownloadIcon />
          {t("payroll.runs.download_csv")}
        </Button>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("payroll.register.employee")}</TableHead>
              <TableHead>{t("payroll.runs.fields.tin")}</TableHead>
              {hasPension && (
                <TableHead>{t("payroll.runs.fields.pension_number")}</TableHead>
              )}
              {hasMembership && (
                <TableHead>{t("payroll.runs.fields.membership")}</TableHead>
              )}
              <TableHead className="text-right">
                {t("payroll.payslip.base")}
              </TableHead>
              {hasEmployee && (
                <TableHead className="text-right">
                  {t("payroll.runs.fields.employee_share")}
                </TableHead>
              )}
              {hasEmployer && (
                <TableHead className="text-right">
                  {t("payroll.runs.fields.employer_share")}
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {s.rows.map((r) => (
              <TableRow key={r.employeeNumber}>
                <TableCell>
                  <div className="font-medium">{r.employeeName}</div>
                  <div className="text-xs text-muted-foreground">
                    {r.employeeNumber}
                  </div>
                </TableCell>
                <TableCell>{r.tin ?? "—"}</TableCell>
                {hasPension && <TableCell>{r.pensionNumber ?? "—"}</TableCell>}
                {hasMembership && (
                  <TableCell>{r.membershipNumber ?? "—"}</TableCell>
                )}
                <TableCell className="text-right tabular-nums">
                  {amount(r.base)}
                </TableCell>
                {hasEmployee && (
                  <TableCell className="text-right tabular-nums">
                    {amount(r.employeeAmount)}
                  </TableCell>
                )}
                {hasEmployer && (
                  <TableCell className="text-right tabular-nums">
                    {amount(r.employerAmount)}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell
                colSpan={3 + (hasPension ? 1 : 0) + (hasMembership ? 1 : 0)}
              >
                {t("payroll.payslip.total")}
              </TableCell>
              {hasEmployee && (
                <TableCell className="text-right tabular-nums">
                  {amount(s.employeeTotal)}
                </TableCell>
              )}
              {hasEmployer && (
                <TableCell className="text-right tabular-nums">
                  {amount(s.employerTotal)}
                </TableCell>
              )}
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  )
}

function BankTable({ run }: { run: PayRunDetail }) {
  const { t } = useTranslation()
  const missing = run.bankSchedule.filter((r) => !r.bankAccountNumber).length
  const total = run.bankSchedule.reduce((sum, r) => sum + Number(r.net), 0)

  function download() {
    downloadCsv(
      `${run.runNumber}-bank.csv`,
      [
        t("payroll.runs.fields.employee_number"),
        t("payroll.register.employee"),
        t("payroll.runs.fields.bank"),
        t("payroll.runs.fields.branch"),
        t("payroll.runs.fields.account_name"),
        t("payroll.runs.fields.account_number"),
        t("payroll.register.totals.net"),
      ],
      run.bankSchedule.map((r) => [
        r.employeeNumber,
        r.employeeName,
        r.bankName,
        r.bankBranch,
        r.bankAccountName ?? r.employeeName,
        r.bankAccountNumber,
        r.net,
      ])
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>{t("payroll.runs.tabs.bank")}</CardTitle>
          <CardDescription>
            {missing > 0 ? (
              <span className="text-amber-600">
                {t("payroll.runs.bank_missing", { count: missing })}
              </span>
            ) : (
              t("payroll.runs.bank_text")
            )}
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={download}>
          <DownloadIcon />
          {t("payroll.runs.download_csv")}
        </Button>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("payroll.register.employee")}</TableHead>
              <TableHead>{t("payroll.runs.fields.bank")}</TableHead>
              <TableHead>{t("payroll.runs.fields.account_name")}</TableHead>
              <TableHead>{t("payroll.runs.fields.account_number")}</TableHead>
              <TableHead className="text-right">
                {t("payroll.register.totals.net")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {run.bankSchedule.map((r) => (
              <TableRow key={r.employeeNumber}>
                <TableCell>
                  <div className="font-medium">{r.employeeName}</div>
                  <div className="text-xs text-muted-foreground">
                    {r.employeeNumber}
                  </div>
                </TableCell>
                <TableCell>
                  {r.bankName ?? "—"}
                  {r.bankBranch && (
                    <div className="text-xs text-muted-foreground">
                      {r.bankBranch}
                    </div>
                  )}
                </TableCell>
                <TableCell>{r.bankAccountName ?? r.employeeName}</TableCell>
                <TableCell
                  className={r.bankAccountNumber ? "" : "text-amber-600"}
                >
                  {r.bankAccountNumber ?? t("payroll.runs.no_account")}
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {amount(r.net)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={4}>{t("payroll.payslip.total")}</TableCell>
              <TableCell className="text-right tabular-nums">
                {amount(total)}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  )
}

function HistoryTable({ run }: { run: PayRunDetail }) {
  const { t } = useTranslation()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("payroll.runs.tabs.history")}</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("payroll.runs.fields.when")}</TableHead>
              <TableHead>{t("payroll.runs.fields.action")}</TableHead>
              <TableHead>{t("payroll.runs.fields.by")}</TableHead>
              <TableHead>{t("payroll.runs.fields.note")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {run.events.map((e, i) => (
              <TableRow key={i}>
                <TableCell className="tabular-nums">
                  {formatDateTime(e.createdAt)}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">
                    {t(`payroll.runs.actions.${e.action}`)}
                  </Badge>
                </TableCell>
                <TableCell>{e.actor ?? "—"}</TableCell>
                <TableCell className="max-w-xl min-w-48 whitespace-normal">
                  {e.note ?? ""}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function StepDialog({
  run,
  step,
  onClose,
  onDone,
}: {
  run: PayRunDetail
  step: PayRunStep
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const periodLabel = usePeriodLabel()
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const required = STEPS_NEEDING_NOTE.includes(step)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (required && !note.trim()) {
      toast.error(t("contracts.steps.note_required"))
      return
    }
    setBusy(true)
    try {
      toast.success(
        await runPayRunStep(step, run.uniqueId, note.trim() || null)
      )
      onClose()
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormDialog
      title={t(`payroll.runs.steps.${step}.title`)}
      description={t(`payroll.runs.steps.${step}.text`, {
        period: periodLabel(run.period),
        net: amount(run.net),
        currency: run.currency,
        count: run.headcount,
      })}
      onClose={onClose}
      onSubmit={submit}
      isSubmitting={busy}
      submitLabel={t(`payroll.runs.steps.${step}.action`)}
    >
      <Field>
        <FieldLabel htmlFor="run-step-note">
          {required ? t("contracts.steps.reason") : t("contracts.steps.note")}
        </FieldLabel>
        <Textarea
          id="run-step-note"
          value={note}
          rows={3}
          maxLength={1000}
          required={required}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

function PaidDialog({
  run,
  onClose,
  onDone,
}: {
  run: PayRunDetail
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [paidOn, setPaidOn] = useState(todayIso())
  const [reference, setReference] = useState("")
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!reference.trim()) {
      toast.error(t("payroll.runs.reference_required"))
      return
    }
    setBusy(true)
    try {
      toast.success(
        await markPayRunPaid({
          uniqueId: run.uniqueId,
          paidOn,
          paymentReference: reference.trim(),
          note: note.trim() || null,
        })
      )
      onClose()
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormDialog
      title={t("payroll.runs.steps.paid.title")}
      description={t("payroll.runs.steps.paid.text", {
        net: amount(run.net),
        currency: run.currency,
      })}
      onClose={onClose}
      onSubmit={submit}
      isSubmitting={busy}
      submitLabel={t("payroll.runs.steps.paid.action")}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="paid-on">
            {t("payroll.runs.fields.paid_on")}
          </FieldLabel>
          <Input
            id="paid-on"
            type="date"
            value={paidOn}
            min={run.periodStart}
            required
            onChange={(e) => setPaidOn(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="paid-reference">
            {t("payroll.runs.fields.reference")}
          </FieldLabel>
          <Input
            id="paid-reference"
            value={reference}
            maxLength={100}
            required
            onChange={(e) => setReference(e.target.value)}
          />
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="paid-note">{t("contracts.steps.note")}</FieldLabel>
        <Textarea
          id="paid-note"
          value={note}
          rows={2}
          maxLength={1000}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

export default PayRunDetailsPage
