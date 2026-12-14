import { Link, useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import { LogOutIcon } from "lucide-react"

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
import type { ExitSummary } from "@/services/exits"
import { ClearanceProgress, ExitStatusBadge } from "./shared"
import { exitPath, newExitPath } from "./utils"

const OPEN = ["DRAFT", "PENDING_APPROVAL", "APPROVED"]

/** Every exit an employee has had, newest first. */
export function EmployeeExitsPanel({
  employeeUniqueId,
  exits,
  canStart,
}: {
  employeeUniqueId: string
  exits: ExitSummary[]
  /** Manage permission and an employment in progress */
  canStart: boolean
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const open = exits.find((x) => OPEN.includes(x.status))

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>{t("exits.title")}</CardTitle>
        <CardDescription>
          {open
            ? t("exits.employee.open", {
                date: formatCalendarDate(open.lastWorkingDay),
              })
            : t("exits.employee.none")}
        </CardDescription>
        {open ? (
          <CardAction>
            <Button size="sm" variant="outline" asChild>
              <Link to={exitPath(open.uniqueId)}>
                {t("exits.employee.view")}
              </Link>
            </Button>
          </CardAction>
        ) : (
          canStart && (
            <CardAction>
              <Button size="sm" asChild>
                <Link to={newExitPath(employeeUniqueId)}>
                  <LogOutIcon />
                  {t("exits.start")}
                </Link>
              </Button>
            </CardAction>
          )
        )}
      </CardHeader>
      {exits.length > 0 && (
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("exits.fields.reason")}</TableHead>
                <TableHead>{t("exits.fields.noticeDate")}</TableHead>
                <TableHead>{t("exits.fields.lastWorkingDay")}</TableHead>
                <TableHead>{t("exits.clearance.title")}</TableHead>
                <TableHead>{t("rbac.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {exits.map((x) => (
                <TableRow
                  key={x.uniqueId}
                  className="cursor-pointer"
                  onClick={() => navigate(exitPath(x.uniqueId))}
                >
                  <TableCell>{t(`employees.values.${x.reason}`)}</TableCell>
                  <TableCell className="tabular-nums">
                    {x.noticeDate ? formatCalendarDate(x.noticeDate) : "—"}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatCalendarDate(x.lastWorkingDay)}
                  </TableCell>
                  <TableCell>
                    <ClearanceProgress
                      total={x.clearanceTotal}
                      open={x.clearanceOpen}
                    />
                  </TableCell>
                  <TableCell>
                    <ExitStatusBadge status={x.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      )}
    </Card>
  )
}
