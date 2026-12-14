import { Link, useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import { PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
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
import { formatCalendarDate } from "@/lib/format"
import type { ContractFlags, ContractSummary } from "@/services/contracts"
import { ContractNumber, ContractStatusBadge, EndDate, Pay } from "./shared"
import { contractPath, newContractPath } from "./utils"

/** Every contract and version an employee has, newest first. */
export function EmployeeContractsPanel({
  employeeUniqueId,
  contracts,
  canCreate,
}: {
  employeeUniqueId: string
  contracts: (ContractSummary & ContractFlags)[]
  canCreate: boolean
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const current = contracts.find((c) => c.status === "ACTIVE")

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>{t("contracts.title")}</CardTitle>
        <CardDescription>
          {current
            ? t("contracts.employee.current", {
                number: current.contractNumber,
              })
            : t("contracts.employee.none_active")}
        </CardDescription>
        {canCreate && (
          <CardAction>
            <Button size="sm" asChild>
              <Link to={newContractPath(employeeUniqueId, current?.uniqueId)}>
                <PlusIcon />
                {current ? t("contracts.renew") : t("contracts.add")}
              </Link>
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {contracts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("contracts.employee.empty")}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("contracts.fields.contractNumber")}</TableHead>
                <TableHead>{t("contracts.fields.contractType")}</TableHead>
                <TableHead>{t("contracts.fields.position")}</TableHead>
                <TableHead>{t("contracts.fields.startDate")}</TableHead>
                <TableHead>{t("contracts.fields.endDate")}</TableHead>
                <TableHead className="text-right">
                  {t("contracts.fields.basicSalary")}
                </TableHead>
                <TableHead>{t("rbac.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contracts.map((c) => (
                <TableRow
                  key={c.uniqueId}
                  className="cursor-pointer"
                  onClick={() => navigate(contractPath(c.uniqueId))}
                >
                  <TableCell>
                    <ContractNumber
                      number={c.contractNumber}
                      version={c.version}
                    />
                  </TableCell>
                  <TableCell>
                    {t(`employees.values.${c.contractType}`)}
                  </TableCell>
                  <TableCell>{c.position.name}</TableCell>
                  <TableCell className="tabular-nums">
                    {formatCalendarDate(c.startDate)}
                  </TableCell>
                  <TableCell>
                    <EndDate
                      endDate={c.endDate}
                      daysToExpiry={c.daysToExpiry}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <Pay
                      amount={c.basicSalary}
                      currency={c.currency}
                      frequency={c.payFrequency}
                    />
                  </TableCell>
                  <TableCell>
                    <ContractStatusBadge status={c.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
