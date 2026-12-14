import { Link, useLoaderData } from "react-router"
import { LogOutIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/auth-context"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatCalendarDate } from "@/lib/format"
import type { DueEmployee } from "@/services/records"
import { ContractNumber, ContractStatusBadge } from "../contracts/shared"
import { contractPath } from "../contracts/utils"
import { newExitPath } from "../exits/utils"
import type { DueData } from "./loader"
import { employeePath } from "./utils"

function DaysLeft({ days }: { days: number }) {
  const { t } = useTranslation()
  if (days < 0)
    return (
      <Badge variant="destructive">
        {t("employees.due.overdue", { count: -days })}
      </Badge>
    )
  if (days === 0)
    return <Badge variant="secondary">{t("employees.due.today")}</Badge>
  return (
    <span className="text-muted-foreground tabular-nums">
      {t("employees.due.in_days", { count: days })}
    </span>
  )
}

function EmployeeCell({
  uniqueId,
  name,
  number,
}: {
  uniqueId: string
  name: string
  number: string
}) {
  return (
    <div>
      <Link to={employeePath(uniqueId)} className="font-medium hover:underline">
        {name}
      </Link>
      <div className="font-mono text-xs text-muted-foreground">{number}</div>
    </div>
  )
}

function DueCard({
  title,
  description,
  count,
  children,
}: {
  title: string
  description: string
  count: number
  children: React.ReactNode
}) {
  const { t } = useTranslation()
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {count === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("employees.due.none")}
          </p>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  )
}

function EmployeesTable({
  rows,
  dateLabel,
  promotion,
  exitReason,
}: {
  rows: DueEmployee[]
  dateLabel: string
  promotion?: boolean
  /** Adds a "Start exit" action prefilled with this reason and the due date */
  exitReason?: string
}) {
  const { t } = useTranslation()
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t("employees.approvals.employee")}</TableHead>
          <TableHead>{t("employees.fields.position")}</TableHead>
          <TableHead>{t("employees.fields.orgUnit")}</TableHead>
          {promotion && (
            <>
              <TableHead>{t("organisation.fields.cadre")}</TableHead>
              <TableHead className="text-right">
                {t("employees.due.years_in_position")}
              </TableHead>
            </>
          )}
          <TableHead>{dateLabel}</TableHead>
          <TableHead>{t("employees.due.when")}</TableHead>
          {exitReason && <TableHead />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.employee.uniqueId}>
            <TableCell>
              <EmployeeCell
                uniqueId={row.employee.uniqueId}
                name={row.employee.fullName}
                number={row.employee.employeeNumber}
              />
            </TableCell>
            <TableCell>{row.position?.name ?? "—"}</TableCell>
            <TableCell>{row.orgUnit?.name ?? "—"}</TableCell>
            {promotion && (
              <>
                <TableCell>{row.cadre?.name ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {row.yearsInPosition ?? "—"}
                </TableCell>
              </>
            )}
            <TableCell className="tabular-nums">
              {formatCalendarDate(row.dueDate)}
            </TableCell>
            <TableCell>
              <DaysLeft days={row.daysLeft} />
            </TableCell>
            {exitReason && (
              <TableCell className="text-right">
                <Button size="sm" variant="outline" asChild>
                  <Link
                    to={newExitPath(row.employee.uniqueId, {
                      reason: exitReason,
                      date: row.dueDate,
                    })}
                  >
                    <LogOutIcon />
                    {t("exits.start")}
                  </Link>
                </Button>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

const EmployeeDuePage = () => {
  const { t } = useTranslation()
  const due = useLoaderData() as DueData
  const { user } = useAuth()
  const canExit = hasPermission(user, PERMISSIONS.EXITS.MANAGE)
  const counts = {
    ...(due.contracts ? { contracts: due.contracts.length } : {}),
    probations: due.probations.length,
    retirements: due.retirements.length,
    licences: due.licences.length,
    promotions: due.promotions.length,
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("employees.due.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("employees.due.subtitle")}
        </p>
      </div>

      <Tabs defaultValue={due.contracts ? "contracts" : "probations"}>
        <TabsList variant="line">
          {(Object.keys(counts) as (keyof typeof counts)[]).map((key) => (
            <TabsTrigger key={key} value={key}>
              {t(`employees.due.tabs.${key}`)}
              <Badge variant="secondary" className="ml-1">
                {counts[key]}
              </Badge>
            </TabsTrigger>
          ))}
        </TabsList>

        {due.contracts && (
          <TabsContent value="contracts" className="mt-4">
            <DueCard
              title={t("employees.due.tabs.contracts")}
              description={t("employees.due.contracts_text")}
              count={due.contracts.length}
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("employees.approvals.employee")}</TableHead>
                    <TableHead>
                      {t("contracts.fields.contractNumber")}
                    </TableHead>
                    <TableHead>{t("contracts.fields.contractType")}</TableHead>
                    <TableHead>{t("employees.fields.position")}</TableHead>
                    <TableHead>{t("contracts.fields.endDate")}</TableHead>
                    <TableHead>{t("employees.due.when")}</TableHead>
                    <TableHead>{t("rbac.status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {due.contracts.map((c) => (
                    <TableRow key={c.uniqueId}>
                      <TableCell>
                        <EmployeeCell
                          uniqueId={c.employee.uniqueId}
                          name={c.employee.fullName}
                          number={c.employee.employeeNumber}
                        />
                      </TableCell>
                      <TableCell>
                        <Link
                          to={contractPath(c.uniqueId)}
                          className="hover:underline"
                        >
                          <ContractNumber
                            number={c.contractNumber}
                            version={c.version}
                          />
                        </Link>
                      </TableCell>
                      <TableCell>
                        {t(`employees.values.${c.contractType}`)}
                      </TableCell>
                      <TableCell>{c.position.name}</TableCell>
                      <TableCell className="tabular-nums">
                        {c.endDate ? formatCalendarDate(c.endDate) : "—"}
                      </TableCell>
                      <TableCell>
                        {c.daysToExpiry !== null && (
                          <DaysLeft days={c.daysToExpiry} />
                        )}
                      </TableCell>
                      <TableCell>
                        <ContractStatusBadge status={c.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DueCard>
          </TabsContent>
        )}

        <TabsContent value="probations" className="mt-4">
          <DueCard
            title={t("employees.due.tabs.probations")}
            description={t("employees.due.probations_text")}
            count={counts.probations}
          >
            <EmployeesTable
              rows={due.probations}
              dateLabel={t("employees.fields.probationEndDate")}
            />
          </DueCard>
        </TabsContent>

        <TabsContent value="retirements" className="mt-4">
          <DueCard
            title={t("employees.due.tabs.retirements")}
            description={t("employees.due.retirements_text")}
            count={counts.retirements}
          >
            <EmployeesTable
              rows={due.retirements}
              dateLabel={t("employees.fields.retirementDate")}
              exitReason={canExit ? "RETIREMENT" : undefined}
            />
          </DueCard>
        </TabsContent>

        <TabsContent value="licences" className="mt-4">
          <DueCard
            title={t("employees.due.tabs.licences")}
            description={t("employees.due.licences_text")}
            count={counts.licences}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("employees.approvals.employee")}</TableHead>
                  <TableHead>{t("employees.fields.licenceName")}</TableHead>
                  <TableHead>{t("employees.fields.issuingBody")}</TableHead>
                  <TableHead>{t("employees.fields.licenceNumber")}</TableHead>
                  <TableHead>{t("employees.fields.expiresOn")}</TableHead>
                  <TableHead>{t("rbac.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {due.licences.map((l) => (
                  <TableRow key={l.uniqueId}>
                    <TableCell>
                      <EmployeeCell
                        uniqueId={l.employeeUniqueId}
                        name={l.employeeName}
                        number={l.employeeNumber}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      <Link
                        to={`${employeePath(l.employeeUniqueId)}?tab=qualifications`}
                        className="hover:underline"
                      >
                        {l.name}
                      </Link>
                    </TableCell>
                    <TableCell>{l.issuingBody}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {l.licenceNumber ?? "—"}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatCalendarDate(l.expiresOn)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          l.expiryStatus === "EXPIRED"
                            ? "destructive"
                            : "secondary"
                        }
                      >
                        {t(`employees.expiry.${l.expiryStatus}`)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DueCard>
        </TabsContent>

        <TabsContent value="promotions" className="mt-4">
          <DueCard
            title={t("employees.due.tabs.promotions")}
            description={t("employees.due.promotions_text")}
            count={counts.promotions}
          >
            <EmployeesTable
              rows={due.promotions}
              dateLabel={t("employees.due.eligible_from")}
              promotion
            />
          </DueCard>
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default EmployeeDuePage
