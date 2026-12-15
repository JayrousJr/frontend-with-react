import { Link } from "react-router"
import { useTranslation } from "react-i18next"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCurrency, formatDate } from "@/lib/format"
import { ROUTES } from "@/routes/routeConstants"
import type { Compliance } from "@/services/dashboard"

import { DueText, Empty, Figure, Figures, Owners, Section, Tag } from "./parts"
import { monthLabel, num } from "./format"

/**
 * Statutory remittances from the latest pay run, with when each is due and
 * who handles it, plus employment compliance checks.
 */
export function ComplianceSection({ data }: { data: Compliance }) {
  const { t, i18n } = useTranslation()
  const overdue = data.obligations.filter((o) => o.status === "OVERDUE").length
  const total = data.obligations.reduce(
    (s, o) => s + num(o.employeeShare) + num(o.employerShare),
    0
  )
  return (
    <Section
      id="compliance"
      title={t("dash.compliance.title")}
      description={t("dash.compliance.text")}
    >
      <Figures>
        <Figure
          label={t("dash.compliance.to_remit")}
          value={formatCurrency(total)}
          to={ROUTES.PAY_RUNS}
          note={
            overdue > 0 ? (
              <span className="text-destructive">
                {t("dash.compliance.overdue", { count: overdue })}
              </span>
            ) : undefined
          }
        />
        <Figure
          label={t("dash.compliance.without_contract")}
          value={data.withoutContract}
          to={ROUTES.CONTRACTS}
        />
        <Figure
          label={t("dash.compliance.licences_expired")}
          value={data.licencesExpired}
          to={ROUTES.EMPLOYEE_DUE}
        />
      </Figures>
      {data.obligations.length === 0 ? (
        <Empty>{t("dash.compliance.none")}</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("dash.compliance.obligation")}</TableHead>
              <TableHead>{t("dash.compliance.for_month")}</TableHead>
              <TableHead className="text-right">
                {t("dash.compliance.employee_share")}
              </TableHead>
              <TableHead className="text-right">
                {t("dash.compliance.employer_share")}
              </TableHead>
              <TableHead className="text-right">{t("dash.total")}</TableHead>
              <TableHead>{t("dash.cols.due")}</TableHead>
              <TableHead>{t("dash.cols.status")}</TableHead>
              <TableHead>{t("dash.cols.responsible")}</TableHead>
              <TableHead>{t("dash.compliance.evidence")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.obligations.map((o) => (
              <TableRow key={o.name}>
                <TableCell>
                  <div className="font-medium">{o.name}</div>
                  {o.authority && (
                    <div className="text-xs text-muted-foreground">
                      {o.authority}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <Link
                    to={ROUTES.PAY_RUN_DETAILS.replace(
                      ":uniqueId",
                      o.runUniqueId
                    )}
                    className="hover:underline"
                  >
                    {monthLabel(o.period, i18n.language, true)}
                  </Link>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCurrency(o.employeeShare)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCurrency(o.employerShare)}
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatCurrency(num(o.employeeShare) + num(o.employerShare))}
                </TableCell>
                <TableCell>
                  <div className="tabular-nums">{formatDate(o.dueDate)}</div>
                  <div className="text-xs">
                    <DueText days={o.daysLeft} />
                  </div>
                </TableCell>
                <TableCell>
                  <Tag
                    tone={
                      o.status === "OVERDUE"
                        ? "bad"
                        : o.status === "DUE"
                          ? "warn"
                          : "neutral"
                    }
                  >
                    {t(`dash.compliance.status.${o.status}`)}
                  </Tag>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <Owners names={o.owners} total={o.owners.length} />
                </TableCell>
                <TableCell className="text-xs whitespace-normal text-muted-foreground">
                  {o.remittanceRecorded
                    ? t("dash.compliance.recorded")
                    : t("dash.compliance.not_recorded")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <p className="text-xs text-muted-foreground">
        {t("dash.compliance.due_rules")}
      </p>
    </Section>
  )
}
