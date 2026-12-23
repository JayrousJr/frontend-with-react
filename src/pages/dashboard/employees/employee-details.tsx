import { useState } from "react"
import {
  Link,
  useLoaderData,
  useNavigate,
  useRevalidator,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import {
  ArrowLeftIcon,
  ArrowRightLeftIcon,
  BadgeCheckIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  LogOutIcon,
  UserMinusIcon,
  UserPlusIcon,
} from "lucide-react"

import { DetailTable } from "@/components/detail-table"
import { ConfirmDialog } from "@/components/form/form-kit"
import { refLabel } from "@/components/form/refs"
import { HistoryTable } from "@/components/history-sheet"
import { Badge } from "@/components/ui/badge"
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/context/auth-context"
import { countryName } from "@/lib/countries"
import { formatCalendarDate, todayIso } from "@/lib/format"
import type {
  EmployeeDocument,
  Licence,
  Qualification,
  WorkStatusPeriod,
} from "@/services/records"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { ROUTES } from "@/routes/routeConstants"
import {
  cancelAssignment,
  cancelSeparation,
  deleteEmployee,
  deleteEmployeeContact,
  endActingAssignment,
  updateEmployment,
  type Assignment,
  type EmployeeContact,
  type Employment,
} from "@/services/employees"
import {
  ContactDialog,
  DateDialog,
  EmploymentDialog,
  MovementDialog,
  RehireDialog,
  SeparationDialog,
} from "./employee-dialogs"
import {
  DocumentDialog,
  LicenceDialog,
  QualificationDialog,
  WorkStatusDialog,
} from "./records-dialogs"
import {
  DocumentsPanel,
  LicencesPanel,
  QualificationsPanel,
  WorkStatusPanel,
  type RecordActions,
} from "./records-tabs"
import { HomeWard } from "@/components/home-ward"
import { setEmployeeHomeWard } from "@/services/locations"
import { EmployeeContractsPanel } from "../contracts/employee-contracts"
import { EmployeeExitsPanel } from "../exits/employee-exits"
import { EmployeeLeavePanel } from "../leave/employee-leave"
import { EmployeeShiftsPanel } from "../shifts/employee-shifts"
import { exitPath, newExitPath } from "../exits/utils"
import { employeePath } from "./utils"
import type { EmployeeData } from "./loader"
import { EmployeePayPanel } from "./pay-tab"
import { EmployeeSalaryPanel } from "./salary-tab"
import { EmployeeStatusBadge } from "./shared"
import { formatNida, formatTin } from "./utils"

const TABS = [
  "overview",
  "employment",
  "contracts",
  "salary",
  "pay",
  "leave",
  "shifts",
  "exits",
  "contacts",
  "documents",
  "qualifications",
  "history",
] as const
type Tab = (typeof TABS)[number]

type DialogState =
  | { kind: "movement" }
  | { kind: "separation" }
  | { kind: "rehire" }
  | { kind: "employment"; employment: Employment }
  | { kind: "endActing"; assignment: Assignment }
  | { kind: "contact"; contact?: EmployeeContact }
  | { kind: "confirmAppointment"; employment: Employment }
  | { kind: "document"; document?: EmployeeDocument }
  | { kind: "qualification"; qualification?: Qualification }
  | { kind: "licence"; licence?: Licence }
  | { kind: "workStatus"; period?: WorkStatusPeriod }
  | {
      kind: "confirm"
      title: string
      description: string
      confirmLabel?: string
      destructive?: boolean
      run: () => Promise<string>
    }

/** Whole years between a date of birth and today. */
function age(dateOfBirth: string): number {
  const [y, m, d] = dateOfBirth.split("-").map(Number)
  const [ty, tm, td] = todayIso().split("-").map(Number)
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0)
}

function Panel({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

const EmployeeDetailsPage = () => {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const data = useLoaderData() as EmployeeData
  const {
    employee: e,
    employments,
    contacts,
    history,
    options,
    records,
    documentTypes,
    contracts,
    exits,
    payItems,
    payslips,
    salaryHistory,
  } = data
  const [params, setParams] = useSearchParams()
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const canManage = hasPermission(user, PERMISSIONS.EMPLOYEES.MANAGE)
  const canReadLeave = hasPermission(user, PERMISSIONS.LEAVE.READ)
  const canReadShifts = hasPermission(user, PERMISSIONS.SHIFTS.READ)

  const tabParam = params.get("tab") as Tab | null
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : "overview"
  const refresh = () => revalidator.revalidate()
  const close = () => setDialog(null)
  const value = (v: string | null) => (v ? t(`employees.values.${v}`) : null)
  const yesNo = (v: boolean) =>
    v ? t("organisation.yes") : t("organisation.no")

  const latest = employments[0]
  const separated = Boolean(latest?.endDate)
  // With exits, leaving goes through an exit case; a direct separation stays
  // in the menu for recording past departures.
  const canExit =
    Boolean(exits) && hasPermission(user, PERMISSIONS.EXITS.MANAGE)
  const openExit = exits?.find((x) =>
    ["DRAFT", "PENDING_APPROVAL", "APPROVED"].includes(x.status)
  )
  const assignments = employments.flatMap((em) => em.assignments)
  const recordActions: RecordActions = {
    canManage,
    editDocument: (document) => setDialog({ kind: "document", document }),
    editQualification: (qualification) =>
      setDialog({ kind: "qualification", qualification }),
    editLicence: (licence) => setDialog({ kind: "licence", licence }),
    editWorkStatus: (period) => setDialog({ kind: "workStatus", period }),
    confirmDelete: (title, description, run) =>
      setDialog({
        kind: "confirm",
        title,
        description,
        run: async () => {
          const message = await run()
          await refresh()
          return message
        },
      }),
    run: async (change) => {
      try {
        toast.success(await change())
        await refresh()
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t("general_error"))
      }
    },
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-2" asChild>
          <Link to={ROUTES.EMPLOYEES}>
            <ArrowLeftIcon />
            {t("employees.title")}
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight">
              {e.fullName}
              <EmployeeStatusBadge status={e.status} />
              {e.workStatus !== "AT_WORK" && (
                <Badge variant="secondary">
                  {t(`employees.values.${e.workStatus}`)}
                </Badge>
              )}
            </h1>
            <p className="text-sm text-muted-foreground">
              <span className="font-mono">{e.employeeNumber}</span>
              {e.position && <> · {e.position.name}</>}
              {e.orgUnit && <> · {e.orgUnit.name}</>}
            </p>
          </div>
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" asChild>
                <Link
                  to={ROUTES.EMPLOYEE_EDIT.replace(":uniqueId", e.uniqueId)}
                >
                  <PencilIcon />
                  {t("actions.edit")}
                </Link>
              </Button>
              {!separated && (
                <Button
                  variant="outline"
                  onClick={() => setDialog({ kind: "movement" })}
                >
                  <ArrowRightLeftIcon />
                  {t("employees.movement.title")}
                </Button>
              )}
              {separated ? (
                <Button onClick={() => setDialog({ kind: "rehire" })}>
                  <UserPlusIcon />
                  {t("employees.rehire.title")}
                </Button>
              ) : openExit ? (
                <Button variant="outline" asChild>
                  <Link to={exitPath(openExit.uniqueId)}>
                    <LogOutIcon />
                    {t("exits.employee.view")}
                  </Link>
                </Button>
              ) : canExit ? (
                <Button variant="outline" asChild>
                  <Link to={newExitPath(e.uniqueId)}>
                    <LogOutIcon />
                    {t("exits.start")}
                  </Link>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => setDialog({ kind: "separation" })}
                >
                  <UserMinusIcon />
                  {t("employees.separation.title")}
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={t("employees.more")}
                  >
                    <MoreHorizontalIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {!separated && canExit && !openExit && (
                    <>
                      <DropdownMenuItem
                        onClick={() => setDialog({ kind: "separation" })}
                      >
                        {t("exits.separate_directly")}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  {separated && (
                    <>
                      <DropdownMenuItem
                        onClick={() =>
                          setDialog({
                            kind: "confirm",
                            title: t("employees.separation.cancel_title"),
                            description: t("employees.separation.cancel_text", {
                              date: formatCalendarDate(latest.endDate),
                            }),
                            confirmLabel: t(
                              "employees.separation.cancel_confirm"
                            ),
                            destructive: false,
                            run: async () => {
                              const message = await cancelSeparation(e.uniqueId)
                              await refresh()
                              return message
                            },
                          })
                        }
                      >
                        {t("employees.separation.cancel_title")}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() =>
                      setDialog({
                        kind: "confirm",
                        title: t("employees.delete_title", {
                          name: e.fullName,
                        }),
                        description: t("employees.delete_text"),
                        run: async () => {
                          const message = await deleteEmployee(e.uniqueId)
                          navigate(ROUTES.EMPLOYEES)
                          return message
                        },
                      })
                    }
                  >
                    <Trash2Icon />
                    {t("rbac.delete")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(next) => setParams({ tab: next }, { replace: true })}
      >
        <TabsList variant="line">
          <TabsTrigger value="overview">
            {t("employees.tabs.overview")}
          </TabsTrigger>
          <TabsTrigger value="employment">
            {t("employees.tabs.employment")}
          </TabsTrigger>
          {contracts && (
            <TabsTrigger value="contracts">
              {t("employees.tabs.contracts")}
              <Badge variant="secondary" className="ml-1">
                {contracts.length}
              </Badge>
            </TabsTrigger>
          )}
          {salaryHistory && (
            <TabsTrigger value="salary">
              {t("employees.tabs.salary")}
            </TabsTrigger>
          )}
          {payItems && (
            <TabsTrigger value="pay">{t("employees.tabs.pay")}</TabsTrigger>
          )}
          {canReadLeave && (
            <TabsTrigger value="leave">{t("employees.tabs.leave")}</TabsTrigger>
          )}
          {canReadShifts && (
            <TabsTrigger value="shifts">
              {t("employees.tabs.shifts")}
            </TabsTrigger>
          )}
          {exits && (
            <TabsTrigger value="exits">
              {t("employees.tabs.exits")}
              <Badge variant="secondary" className="ml-1">
                {exits.length}
              </Badge>
            </TabsTrigger>
          )}
          <TabsTrigger value="contacts">
            {t("employees.tabs.contacts")}
            <Badge variant="secondary" className="ml-1">
              {contacts.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="documents">
            {t("employees.tabs.documents")}
            <Badge variant="secondary" className="ml-1">
              {records.documents.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="qualifications">
            {t("employees.tabs.qualifications")}
          </TabsTrigger>
          {history && (
            <TabsTrigger value="history">
              {t("employees.tabs.history")}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <Panel title={t("employees.sections.employment")}>
              <DetailTable
                rows={[
                  {
                    label: t("employees.fields.employer"),
                    value: e.employer ? refLabel(e.employer) : null,
                  },
                  {
                    label: t("employees.fields.orgUnit"),
                    value: e.orgUnit ? refLabel(e.orgUnit) : null,
                  },
                  {
                    label: t("employees.fields.position"),
                    value: e.position ? refLabel(e.position) : null,
                  },
                  {
                    label: t("employees.fields.workLocation"),
                    value: e.workLocation ? refLabel(e.workLocation) : null,
                  },
                  {
                    label: t("employees.fields.costCentre"),
                    value: e.costCentre ? refLabel(e.costCentre) : null,
                  },
                  {
                    label: t("employees.fields.manager"),
                    value: e.manager && (
                      <Link
                        to={employeePath(e.manager.uniqueId)}
                        className="hover:underline"
                      >
                        {e.manager.fullName} ({e.manager.employeeNumber})
                      </Link>
                    ),
                  },
                  {
                    label: t("employees.fields.employmentType"),
                    value: value(e.employmentType),
                  },
                  {
                    label: t("employees.fields.hireDate"),
                    value: formatCalendarDate(e.hireDate),
                  },
                  {
                    label: t("employees.fields.probationEndDate"),
                    value: e.probationEndDate
                      ? formatCalendarDate(e.probationEndDate)
                      : null,
                  },
                  {
                    label: t("employees.fields.confirmationDate"),
                    value: e.confirmationDate
                      ? formatCalendarDate(e.confirmationDate)
                      : null,
                    hidden: !e.probationEndDate && !e.confirmationDate,
                  },
                  {
                    label: t("employees.fields.lastDay"),
                    value: formatCalendarDate(e.endDate),
                    hidden: !e.endDate,
                  },
                  {
                    label: t("employees.fields.retirementDate"),
                    value: formatCalendarDate(e.retirementDate),
                  },
                ]}
              />
            </Panel>

            <Panel title={t("employees.sections.personal")}>
              <DetailTable
                rows={[
                  {
                    label: t("employees.fields.firstName"),
                    value: e.firstName,
                  },
                  {
                    label: t("employees.fields.middleName"),
                    value: e.middleName,
                  },
                  {
                    label: t("employees.fields.lastName"),
                    value: e.lastName,
                  },
                  {
                    label: t("employees.fields.preferredName"),
                    value: e.preferredName,
                  },
                  {
                    label: t("employees.fields.dateOfBirth"),
                    value: `${formatCalendarDate(e.dateOfBirth)} (${t(
                      "employees.age",
                      { count: age(e.dateOfBirth) }
                    )})`,
                  },
                  {
                    label: t("employees.fields.gender"),
                    value: value(e.gender),
                  },
                  {
                    label: t("employees.fields.maritalStatus"),
                    value: value(e.maritalStatus),
                  },
                  {
                    label: t("employees.fields.nationality"),
                    value: countryName(e.nationality, i18n.language),
                  },
                ]}
              />
            </Panel>

            <Panel
              title={t("employees.sections.identification")}
              description={
                e.identifiersMasked ? t("employees.form.masked") : undefined
              }
            >
              <DetailTable
                rows={[
                  {
                    label: t("employees.fields.nidaNumber"),
                    value: formatNida(e.nidaNumber),
                  },
                  {
                    label: t("employees.fields.tin"),
                    value: formatTin(e.tin),
                  },
                  {
                    label: t("employees.fields.passportNumber"),
                    value: e.passportNumber,
                  },
                  {
                    label: t("employees.fields.pensionScheme"),
                    value: value(e.pensionScheme),
                  },
                  {
                    label: t("employees.fields.pensionNumber"),
                    value: e.pensionNumber,
                  },
                  {
                    label: t("employees.fields.heslbIndexNumber"),
                    value: e.heslbIndexNumber,
                  },
                  {
                    label: t("employees.fields.heslbBeneficiary"),
                    value: yesNo(e.heslbBeneficiary),
                  },
                ]}
              />
            </Panel>

            <Panel
              title={t("employees.sections.bank")}
              description={
                e.identifiersMasked ? t("employees.form.masked") : undefined
              }
            >
              <DetailTable
                rows={[
                  {
                    label: t("employees.fields.bankName"),
                    value: e.bankName,
                  },
                  {
                    label: t("employees.fields.bankBranch"),
                    value: e.bankBranch,
                  },
                  {
                    label: t("employees.fields.bankAccountName"),
                    value: e.bankAccountName,
                  },
                  {
                    label: t("employees.fields.bankAccountNumber"),
                    value: e.bankAccountNumber && (
                      <span className="font-mono">{e.bankAccountNumber}</span>
                    ),
                  },
                ]}
              />
            </Panel>

            <Panel title={t("employees.sections.contact")}>
              <DetailTable
                rows={[
                  { label: t("employees.fields.phone"), value: e.phone },
                  {
                    label: t("employees.fields.workEmail"),
                    value: e.workEmail,
                  },
                  {
                    label: t("employees.fields.personalEmail"),
                    value: e.personalEmail,
                  },
                  {
                    label: t("employees.fields.postalAddress"),
                    value: e.postalAddress,
                  },
                  {
                    label: t("employees.fields.residentialAddress"),
                    value: e.residentialAddress,
                  },
                  {
                    label: t("locations.home"),
                    value: (
                      <HomeWard
                        ward={e.homeWard ?? null}
                        canEdit={canManage}
                        save={(w) => setEmployeeHomeWard(e.uniqueId, w)}
                        onSaved={() => void revalidator.revalidate()}
                      />
                    ),
                  },
                ]}
              />
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="employment" className="mt-4 space-y-6">
          <Panel
            title={t("employees.employment.positions")}
            description={t("employees.employment.positions_text")}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("employees.fields.position")}</TableHead>
                  <TableHead>{t("employees.fields.orgUnit")}</TableHead>
                  <TableHead>{t("employees.fields.kind")}</TableHead>
                  <TableHead>{t("employees.fields.reason")}</TableHead>
                  <TableHead>{t("employees.fields.effectiveFrom")}</TableHead>
                  <TableHead>{t("employees.fields.effectiveTo")}</TableHead>
                  <TableHead>{t("employees.fields.note")}</TableHead>
                  {canManage && (
                    <TableHead className="text-right">
                      {t("rbac.actions")}
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((a) => (
                  <TableRow key={a.uniqueId}>
                    <TableCell>
                      <div className="font-medium">{a.position.name}</div>
                    </TableCell>
                    <TableCell>{a.orgUnit.name}</TableCell>
                    <TableCell>
                      <Badge
                        variant={a.kind === "ACTING" ? "secondary" : "outline"}
                      >
                        {value(a.kind)}
                      </Badge>
                    </TableCell>
                    <TableCell>{value(a.reason)}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatCalendarDate(a.effectiveFrom)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {a.effectiveTo ? (
                        formatCalendarDate(a.effectiveTo)
                      ) : a.isCurrent ? (
                        <Badge>{t("employees.current")}</Badge>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="max-w-56 text-muted-foreground">
                      <div className="truncate">{a.note ?? "—"}</div>
                      {a.appointmentAuthority && (
                        <div className="truncate text-xs">
                          {t("employees.employment.authority", {
                            authority: a.appointmentAuthority,
                          })}
                        </div>
                      )}
                    </TableCell>
                    {canManage && (
                      <TableCell className="text-right whitespace-nowrap">
                        {a.kind === "ACTING" &&
                          (!a.effectiveTo || a.effectiveTo >= todayIso()) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setDialog({ kind: "endActing", assignment: a })
                              }
                            >
                              {t("employees.employment.end_acting")}
                            </Button>
                          )}
                        {a.reason !== "APPOINTMENT" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive"
                            onClick={() =>
                              setDialog({
                                kind: "confirm",
                                title: t("employees.employment.cancel_title"),
                                description: t(
                                  "employees.employment.cancel_text",
                                  { position: a.position.name }
                                ),
                                confirmLabel: t(
                                  "employees.employment.cancel_confirm"
                                ),
                                run: async () => {
                                  const message = await cancelAssignment(
                                    a.uniqueId
                                  )
                                  await refresh()
                                  return message
                                },
                              })
                            }
                          >
                            {t("employees.employment.cancel")}
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>

          <Panel
            title={t("employees.employment.episodes")}
            description={t("employees.employment.episodes_text")}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("employees.fields.hireDate")}</TableHead>
                  <TableHead>{t("employees.fields.lastDay")}</TableHead>
                  <TableHead>{t("employees.fields.employmentType")}</TableHead>
                  <TableHead>
                    {t("employees.fields.probationEndDate")}
                  </TableHead>
                  <TableHead>
                    {t("employees.fields.confirmationDate")}
                  </TableHead>
                  <TableHead>{t("employees.fields.workLocation")}</TableHead>
                  <TableHead>
                    {t("employees.fields.separationReason")}
                  </TableHead>
                  {canManage && (
                    <TableHead className="text-right">
                      {t("rbac.actions")}
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {employments.map((em) => (
                  <TableRow key={em.uniqueId}>
                    <TableCell className="tabular-nums">
                      {formatCalendarDate(em.hireDate)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {em.endDate ? (
                        formatCalendarDate(em.endDate)
                      ) : (
                        <Badge>{t("employees.current")}</Badge>
                      )}
                    </TableCell>
                    <TableCell>{value(em.employmentType)}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatCalendarDate(em.probationEndDate)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {em.confirmationDate ? (
                        formatCalendarDate(em.confirmationDate)
                      ) : em.probationEndDate && !em.endDate ? (
                        <Badge variant="outline">
                          {t("employees.employment.on_probation")}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>{em.workLocation?.name ?? "—"}</TableCell>
                    <TableCell className="whitespace-normal">
                      {value(em.separationReason) ?? "—"}
                      {em.separationNote && (
                        <div className="text-xs text-muted-foreground">
                          {em.separationNote}
                        </div>
                      )}
                    </TableCell>
                    {canManage && (
                      <TableCell className="text-right whitespace-nowrap">
                        {em.probationEndDate &&
                          !em.confirmationDate &&
                          !em.endDate && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setDialog({
                                  kind: "confirmAppointment",
                                  employment: em,
                                })
                              }
                            >
                              <BadgeCheckIcon />
                              {t("employees.employment.confirm")}
                            </Button>
                          )}
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t("employees.employment.edit")}
                          onClick={() =>
                            setDialog({ kind: "employment", employment: em })
                          }
                        >
                          <PencilIcon className="size-4" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>

          <WorkStatusPanel
            periods={records.workStatuses}
            actions={recordActions}
          />
        </TabsContent>

        <TabsContent value="contacts" className="mt-4">
          <Panel
            title={t("employees.tabs.contacts")}
            description={t("employees.contacts.text")}
            action={
              canManage && (
                <Button onClick={() => setDialog({ kind: "contact" })}>
                  <PlusIcon />
                  {t("employees.contacts.add")}
                </Button>
              )
            }
          >
            {contacts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {t("employees.contacts.none")}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("employees.fields.name")}</TableHead>
                    <TableHead>{t("employees.fields.relationship")}</TableHead>
                    <TableHead>{t("employees.fields.phone")}</TableHead>
                    <TableHead>{t("employees.fields.email")}</TableHead>
                    <TableHead>{t("employees.fields.address")}</TableHead>
                    <TableHead>{t("employees.fields.isNextOfKin")}</TableHead>
                    <TableHead>
                      {t("employees.fields.isEmergencyContact")}
                    </TableHead>
                    {canManage && (
                      <TableHead className="text-right">
                        {t("rbac.actions")}
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contacts.map((c) => (
                    <TableRow key={c.uniqueId}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell>{value(c.relationship)}</TableCell>
                      <TableCell>{c.phone ?? "—"}</TableCell>
                      <TableCell>{c.email ?? "—"}</TableCell>
                      <TableCell className="max-w-56 truncate">
                        {c.address ?? "—"}
                      </TableCell>
                      <TableCell>{yesNo(c.isNextOfKin)}</TableCell>
                      <TableCell>{yesNo(c.isEmergencyContact)}</TableCell>
                      {canManage && (
                        <TableCell className="text-right whitespace-nowrap">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t("employees.contacts.edit")}
                            onClick={() =>
                              setDialog({ kind: "contact", contact: c })
                            }
                          >
                            <PencilIcon className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            aria-label={t("rbac.delete")}
                            onClick={() =>
                              setDialog({
                                kind: "confirm",
                                title: t("employees.contacts.delete_title", {
                                  name: c.name,
                                }),
                                description: t(
                                  "employees.contacts.delete_text"
                                ),
                                run: async () => {
                                  const message = await deleteEmployeeContact(
                                    c.uniqueId
                                  )
                                  await refresh()
                                  return message
                                },
                              })
                            }
                          >
                            <Trash2Icon className="size-4" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Panel>
        </TabsContent>

        {salaryHistory && (
          <TabsContent value="salary" className="mt-4">
            <EmployeeSalaryPanel
              employeeUniqueId={e.uniqueId}
              history={salaryHistory}
              canManage={hasPermission(user, PERMISSIONS.CONTRACTS.MANAGE)}
              onSaved={refresh}
            />
          </TabsContent>
        )}

        {payItems && (
          <TabsContent value="pay" className="mt-4">
            <EmployeePayPanel
              employeeUniqueId={e.uniqueId}
              items={payItems}
              payslips={payslips ?? []}
              canManage={hasPermission(user, PERMISSIONS.PAYROLL.MANAGE)}
            />
          </TabsContent>
        )}

        {canReadLeave && (
          <TabsContent value="leave" className="mt-4">
            <EmployeeLeavePanel
              employee={{ uniqueId: e.uniqueId, fullName: e.fullName }}
            />
          </TabsContent>
        )}

        {canReadShifts && (
          <TabsContent value="shifts" className="mt-4">
            <EmployeeShiftsPanel employeeUniqueId={e.uniqueId} />
          </TabsContent>
        )}

        {exits && (
          <TabsContent value="exits" className="mt-4">
            <EmployeeExitsPanel
              employeeUniqueId={e.uniqueId}
              exits={exits}
              canStart={canExit && !separated}
            />
          </TabsContent>
        )}

        {contracts && (
          <TabsContent value="contracts" className="mt-4">
            <EmployeeContractsPanel
              employeeUniqueId={e.uniqueId}
              contracts={contracts}
              canCreate={
                hasPermission(user, PERMISSIONS.CONTRACTS.MANAGE) &&
                e.status !== "SEPARATED"
              }
            />
          </TabsContent>
        )}

        <TabsContent value="documents" className="mt-4">
          <DocumentsPanel
            documents={records.documents}
            actions={recordActions}
          />
        </TabsContent>

        <TabsContent value="qualifications" className="mt-4 space-y-6">
          <QualificationsPanel
            qualifications={records.qualifications}
            actions={recordActions}
          />
          <LicencesPanel licences={records.licences} actions={recordActions} />
        </TabsContent>

        {history && (
          <TabsContent value="history" className="mt-4">
            <Panel title={t("employees.tabs.history")}>
              <HistoryTable
                logs={history}
                format={(field, v) => {
                  if (typeof v !== "string") return undefined
                  if (field === "nationality")
                    return countryName(v, i18n.language) ?? v
                  if (field === "nidaNumber") return formatNida(v) ?? v
                  if (field === "tin") return formatTin(v) ?? v
                  if (field === "workStatus") return t(`employees.values.${v}`)
                  return undefined
                }}
              />
            </Panel>
          </TabsContent>
        )}
      </Tabs>

      {dialog?.kind === "movement" && (
        <MovementDialog
          employee={e}
          options={options}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "separation" && (
        <SeparationDialog employee={e} onClose={close} onSaved={refresh} />
      )}
      {dialog?.kind === "rehire" && (
        <RehireDialog
          employee={e}
          options={options}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "employment" && (
        <EmploymentDialog
          employment={dialog.employment}
          options={options}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "endActing" && (
        <DateDialog
          title={t("employees.employment.end_acting")}
          label={t("employees.fields.lastDay")}
          description={dialog.assignment.position.name}
          onClose={close}
          onConfirm={async (date) => {
            const message = await endActingAssignment(
              dialog.assignment.uniqueId,
              date
            )
            await refresh()
            return message
          }}
        />
      )}
      {dialog?.kind === "contact" && (
        <ContactDialog
          employee={e}
          contact={dialog.contact}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "confirmAppointment" && (
        <DateDialog
          title={t("employees.employment.confirm_title")}
          label={t("employees.fields.confirmationDate")}
          description={t("employees.employment.confirm_text", {
            date: formatCalendarDate(dialog.employment.probationEndDate),
          })}
          initial={
            dialog.employment.probationEndDate &&
            dialog.employment.probationEndDate < todayIso()
              ? dialog.employment.probationEndDate
              : todayIso()
          }
          submitLabel={t("employees.employment.confirm")}
          onClose={close}
          onConfirm={async (date) => {
            const message = await updateEmployment({
              uniqueId: dialog.employment.uniqueId,
              confirmationDate: date,
            })
            await refresh()
            return message
          }}
        />
      )}
      {dialog?.kind === "document" && (
        <DocumentDialog
          employeeUniqueId={e.uniqueId}
          document={dialog.document}
          types={documentTypes}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "qualification" && (
        <QualificationDialog
          employeeUniqueId={e.uniqueId}
          qualification={dialog.qualification}
          documents={records.documents}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "licence" && (
        <LicenceDialog
          employeeUniqueId={e.uniqueId}
          licence={dialog.licence}
          documents={records.documents}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "workStatus" && (
        <WorkStatusDialog
          employeeUniqueId={e.uniqueId}
          period={dialog.period}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "confirm" && (
        <ConfirmDialog
          title={dialog.title}
          description={dialog.description}
          confirmLabel={dialog.confirmLabel}
          destructive={dialog.destructive}
          onClose={close}
          onConfirm={dialog.run}
        />
      )}
    </div>
  )
}

export default EmployeeDetailsPage
