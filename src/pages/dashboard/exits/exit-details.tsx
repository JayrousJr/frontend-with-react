import { Fragment, useState } from "react"
import { Link, useLoaderData, useNavigate, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import {
  ArrowLeftIcon,
  CheckIcon,
  FileBadgeIcon,
  MessageSquareTextIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  PrinterIcon,
  RotateCcwIcon,
  SendIcon,
  Trash2Icon,
  UserCheckIcon,
} from "lucide-react"
import { toast } from "sonner"

import { ApprovalPanel } from "@/components/approval-panel"
import { useApproval } from "@/hooks/use-approval"
import { ConfirmDialog } from "@/components/form/form-kit"
import { refLabel } from "@/components/form/refs"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { formatCalendarDate, formatDateTime } from "@/lib/format"
import { ROUTES } from "@/routes/routeConstants"
import {
  deleteClearanceItem,
  deleteExit,
  setClearanceItem,
  type ClearanceItem,
  type ExitStep,
} from "@/services/exits"
import { employeePath } from "../employees/utils"
import {
  AddItemDialog,
  CertificateDialog,
  ExitStepDialog,
  InterviewDialog,
  WaiveDialog,
} from "./exit-dialogs"
import { FinalPay } from "./final-pay"
import type { ExitData } from "./loader"
import { ClearanceBadge, ClearanceProgress, ExitStatusBadge } from "./shared"
import { exitCertificatePath, exitEditPath } from "./utils"

type Open =
  | { kind: "step"; step: ExitStep }
  | { kind: "waive"; item: ClearanceItem }
  | { kind: "add" }
  | { kind: "interview" }
  | { kind: "certificate" }
  | { kind: "delete" }
  | null

function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <Table>
      <TableBody>
        {rows.map(([label, value]) => (
          <TableRow key={label}>
            <TableCell className="w-56 align-top text-muted-foreground">
              {label}
            </TableCell>
            <TableCell className="whitespace-normal">{value ?? "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

const ExitDetailsPage = () => {
  const { t } = useTranslation()
  const { exit, settlement } = useLoaderData() as ExitData
  const approval = useApproval("EXIT", exit.uniqueId, exit)
  // The approval flow says who decides; exits submitted before flows
  // existed fall back to the permission.
  const waiting = exit.status === "PENDING_APPROVAL"
  const decides = approval === null ? exit.canApprove : !!approval?.canDecide
  const x = {
    ...exit,
    canApprove: waiting && decides,
    canReturn: waiting && (approval === null ? exit.canReturn : decides),
  }
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const [open, setOpen] = useState<Open>(null)
  const [busyItem, setBusyItem] = useState<string | null>(null)
  const refresh = () => void revalidator.revalidate()
  const step = (s: ExitStep) => () => setOpen({ kind: "step", step: s })

  async function itemAction(uniqueId: string, action: () => Promise<string>) {
    setBusyItem(uniqueId)
    try {
      toast.success(await action())
      refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusyItem(null)
    }
  }

  const primary: React.ReactNode = x.canEdit ? (
    <>
      <Button variant="outline" asChild>
        <Link to={exitEditPath(x.uniqueId)}>
          <PencilIcon />
          {t("actions.edit")}
        </Link>
      </Button>
      {x.canSubmit && (
        <Button onClick={step("submit")}>
          <SendIcon />
          {t("exits.steps.submit.action")}
        </Button>
      )}
    </>
  ) : x.canApprove ? (
    <Button onClick={step("approve")}>
      <CheckIcon />
      {t("exits.steps.approve.action")}
    </Button>
  ) : x.status === "APPROVED" && x.canClear ? (
    <Button onClick={step("complete")} disabled={!x.canComplete}>
      <UserCheckIcon />
      {t("exits.steps.complete.action")}
    </Button>
  ) : x.status === "COMPLETED" && x.certificateIssuedOn ? (
    <Button variant="outline" asChild>
      <Link to={exitCertificatePath(x.uniqueId)}>
        <PrinterIcon />
        {t("exits.certificate.print")}
      </Link>
    </Button>
  ) : x.canIssueCertificate ? (
    <Button onClick={() => setOpen({ kind: "certificate" })}>
      <FileBadgeIcon />
      {t("exits.certificate.issue")}
    </Button>
  ) : null

  const menu: { label: string; onSelect: () => void; danger?: boolean }[] = []
  if (x.canRecordInterview) {
    menu.push({
      label: x.interviewDate
        ? t("exits.interview.edit")
        : t("exits.interview.record"),
      onSelect: () => setOpen({ kind: "interview" }),
    })
  }
  if (x.canIssueCertificate && x.certificateIssuedOn) {
    menu.push({
      label: t("exits.certificate.reissue"),
      onSelect: () => setOpen({ kind: "certificate" }),
    })
  }
  if (x.canReturn) {
    menu.push({
      label: t("exits.steps.return.action"),
      onSelect: step("return"),
    })
  }
  if (x.canWithdraw) {
    menu.push({
      label: t("exits.steps.withdraw.action"),
      onSelect: step("withdraw"),
    })
  }
  if (x.canCancel) {
    menu.push({
      label: t("exits.steps.cancel.action"),
      onSelect: step("cancel"),
      danger: true,
    })
  }
  if (x.canEdit) {
    menu.push({
      label: t("exits.discard"),
      onSelect: () => setOpen({ kind: "delete" }),
      danger: true,
    })
  }

  const last = x.history.at(-1)
  const returned =
    x.status === "DRAFT" && last?.action === "RETURNED" ? last : null

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-2" asChild>
          <Link to={ROUTES.EXITS}>
            <ArrowLeftIcon />
            {t("exits.title")}
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {x.employee.fullName}
              </h1>
              <ExitStatusBadge status={x.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              <Link
                to={employeePath(x.employee.uniqueId)}
                className="font-mono hover:underline"
              >
                {x.employee.employeeNumber}
              </Link>
              {x.position && <> · {x.position.name}</>}
              {x.orgUnit && <> · {refLabel(x.orgUnit)}</>} ·{" "}
              {t(`employees.values.${x.reason}`)}
            </p>
          </div>
          <div className="flex gap-2">
            {primary}
            {menu.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={t("rbac.actions")}
                  >
                    <MoreHorizontalIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {menu.map((item, i) => (
                    <Fragment key={item.label}>
                      {item.danger && i > 0 && !menu[i - 1].danger && (
                        <DropdownMenuSeparator />
                      )}
                      <DropdownMenuItem
                        variant={item.danger ? "destructive" : "default"}
                        onSelect={item.onSelect}
                      >
                        {item.label}
                      </DropdownMenuItem>
                    </Fragment>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </div>

      {returned && (
        <Alert>
          <RotateCcwIcon />
          <AlertTitle>
            {t("exits.returned_by", {
              name: returned.actor ?? "—",
              date: formatDateTime(returned.at),
            })}
          </AlertTitle>
          <AlertDescription>{returned.note}</AlertDescription>
        </Alert>
      )}
      {x.status === "APPROVED" && x.clearanceOpen > 0 && (
        <Alert>
          <CheckIcon />
          <AlertTitle>
            {t("exits.clearance.waiting", { count: x.clearanceOpen })}
          </AlertTitle>
          <AlertDescription>
            {t("exits.clearance.waiting_text")}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("exits.sections.details")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Facts
              rows={[
                [t("exits.fields.reason"), t(`employees.values.${x.reason}`)],
                [t("exits.fields.hireDate"), formatCalendarDate(x.hireDate)],
                [
                  t("exits.fields.noticeDate"),
                  x.noticeDate ? formatCalendarDate(x.noticeDate) : null,
                ],
                [
                  t("exits.fields.lastWorkingDay"),
                  formatCalendarDate(x.lastWorkingDay),
                ],
                [
                  t("exits.fields.requiredNotice"),
                  x.requiredNoticeDays === null
                    ? null
                    : t("contracts.days", { count: x.requiredNoticeDays }),
                ],
                [
                  t("exits.fields.noticeGiven"),
                  x.noticeGivenDays === null ? null : (
                    <span>
                      {t("contracts.days", { count: x.noticeGivenDays })}
                      {Boolean(x.noticeShortfallDays) && (
                        <span className="text-amber-600 dark:text-amber-500">
                          {" "}
                          ·{" "}
                          {t("exits.notice.short", {
                            count: x.noticeShortfallDays ?? 0,
                          })}
                        </span>
                      )}
                    </span>
                  ),
                ],
                [
                  t("exits.fields.note"),
                  x.note ? (
                    <span className="whitespace-pre-wrap">{x.note}</span>
                  ) : null,
                ],
              ]}
            />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("exits.sections.approval")}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableBody>
                  {(
                    [
                      [t("exits.trail.prepared"), x.preparedBy, x.preparedAt],
                      [t("exits.trail.submitted"), null, x.submittedAt],
                      [t("exits.trail.approved"), x.approvedBy, x.approvedAt],
                      [
                        t("exits.trail.completed"),
                        x.completedBy,
                        x.completedAt,
                      ],
                    ] as [string, string | null, string | null][]
                  ).map(([label, who, when]) => (
                    <TableRow key={label}>
                      <TableCell className="text-muted-foreground">
                        {label}
                      </TableCell>
                      <TableCell>{when ? (who ?? "") : "—"}</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                        {when ? formatDateTime(when) : ""}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell className="text-muted-foreground">
                      {t("exits.certificate.title")}
                    </TableCell>
                    <TableCell>
                      {x.certificateIssuedOn ? (
                        <Link
                          to={exitCertificatePath(x.uniqueId)}
                          className="hover:underline"
                        >
                          {t("exits.certificate.view")}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                      {x.certificateIssuedOn
                        ? formatCalendarDate(x.certificateIssuedOn)
                        : ""}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("exits.interview.title")}</CardTitle>
              {x.canRecordInterview && (
                <CardAction>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setOpen({ kind: "interview" })}
                  >
                    <MessageSquareTextIcon />
                    {x.interviewDate
                      ? t("exits.interview.edit")
                      : t("exits.interview.record")}
                  </Button>
                </CardAction>
              )}
            </CardHeader>
            <CardContent>
              {x.interviewDate ? (
                <Facts
                  rows={[
                    [
                      t("exits.interview.date"),
                      formatCalendarDate(x.interviewDate),
                    ],
                    [t("exits.interview.by"), x.interviewedBy],
                    [
                      t("exits.interview.rehire"),
                      t(
                        `exits.interview.rehire_values.${
                          x.eligibleForRehire === null
                            ? "UNDECIDED"
                            : x.eligibleForRehire
                              ? "YES"
                              : "NO"
                        }`
                      ),
                    ],
                    [
                      t("exits.interview.notes"),
                      x.interviewNotes ? (
                        <span className="whitespace-pre-wrap">
                          {x.interviewNotes}
                        </span>
                      ) : null,
                    ],
                  ]}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("exits.interview.none")}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("exits.clearance.title")}</CardTitle>
          <CardDescription>
            {x.clearanceTotal === 0 ? (
              t("exits.clearance.not_started")
            ) : (
              <ClearanceProgress
                total={x.clearanceTotal}
                open={x.clearanceOpen}
              />
            )}
          </CardDescription>
          {x.canClear && (
            <CardAction>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpen({ kind: "add" })}
              >
                <PlusIcon />
                {t("exits.clearance.add")}
              </Button>
            </CardAction>
          )}
        </CardHeader>
        {x.clearance.length > 0 && (
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("exits.clearance.item")}</TableHead>
                  <TableHead>{t("rbac.status")}</TableHead>
                  <TableHead>{t("exits.fields.note")}</TableHead>
                  <TableHead>{t("exits.clearance.done_by")}</TableHead>
                  {x.canClear && (
                    <TableHead className="text-right">
                      {t("rbac.actions")}
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {x.clearance.map((item) => (
                  <TableRow key={item.uniqueId}>
                    <TableCell className="font-medium whitespace-normal">
                      {item.name}
                    </TableCell>
                    <TableCell>
                      <ClearanceBadge status={item.status} />
                    </TableCell>
                    <TableCell className="max-w-80 whitespace-normal text-muted-foreground">
                      {item.note ?? ""}
                    </TableCell>
                    <TableCell>
                      {item.doneAt ? (
                        <div>
                          <div>{item.doneBy ?? ""}</div>
                          <div className="text-xs text-muted-foreground tabular-nums">
                            {formatDateTime(item.doneAt)}
                          </div>
                        </div>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    {x.canClear && (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {item.status === "PENDING" ? (
                            <>
                              <Button
                                size="sm"
                                disabled={busyItem === item.uniqueId}
                                onClick={() =>
                                  itemAction(item.uniqueId, () =>
                                    setClearanceItem({
                                      uniqueId: item.uniqueId,
                                      status: "CLEARED",
                                    })
                                  )
                                }
                              >
                                <CheckIcon />
                                {t("exits.clearance.clear")}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setOpen({ kind: "waive", item })}
                              >
                                {t("exits.clearance.waive")}
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={t("exits.clearance.remove")}
                                disabled={busyItem === item.uniqueId}
                                onClick={() =>
                                  itemAction(item.uniqueId, () =>
                                    deleteClearanceItem(item.uniqueId)
                                  )
                                }
                              >
                                <Trash2Icon />
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busyItem === item.uniqueId}
                              onClick={() =>
                                itemAction(item.uniqueId, () =>
                                  setClearanceItem({
                                    uniqueId: item.uniqueId,
                                    status: "PENDING",
                                  })
                                )
                              }
                            >
                              <RotateCcwIcon />
                              {t("exits.clearance.undo")}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        )}
      </Card>

      <FinalPay exit={x} settlement={settlement} onDone={refresh} />

      <ApprovalPanel approval={approval} />

      <Card>
        <CardHeader>
          <CardTitle>{t("exits.sections.history")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("exits.fields.when")}</TableHead>
                <TableHead>{t("exits.fields.step")}</TableHead>
                <TableHead>{t("exits.fields.by")}</TableHead>
                <TableHead>{t("exits.fields.note")}</TableHead>
                <TableHead>{t("rbac.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...x.history].reverse().map((h, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs tabular-nums">
                    {formatDateTime(h.at)}
                  </TableCell>
                  <TableCell>{t(`exits.actions.${h.action}`)}</TableCell>
                  <TableCell>
                    {h.actor ?? (
                      <span className="text-muted-foreground">
                        {t("contracts.system")}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-80 whitespace-normal">
                    {h.note ?? ""}
                  </TableCell>
                  <TableCell>
                    <ExitStatusBadge status={h.toStatus} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {open?.kind === "step" && (
        <ExitStepDialog
          exit={x}
          step={open.step}
          onClose={() => setOpen(null)}
          onDone={refresh}
        />
      )}
      {open?.kind === "waive" && (
        <WaiveDialog
          item={open.item}
          onClose={() => setOpen(null)}
          onDone={refresh}
        />
      )}
      {open?.kind === "add" && (
        <AddItemDialog
          exit={x}
          onClose={() => setOpen(null)}
          onDone={refresh}
        />
      )}
      {open?.kind === "interview" && (
        <InterviewDialog
          exit={x}
          onClose={() => setOpen(null)}
          onDone={refresh}
        />
      )}
      {open?.kind === "certificate" && (
        <CertificateDialog
          exit={x}
          onClose={() => setOpen(null)}
          onDone={refresh}
        />
      )}
      {open?.kind === "delete" && (
        <ConfirmDialog
          title={t("exits.discard_title")}
          description={t("exits.discard_text", { name: x.employee.fullName })}
          confirmLabel={t("exits.discard")}
          onClose={() => setOpen(null)}
          onConfirm={async () => {
            const message = await deleteExit(x.uniqueId)
            navigate(`${employeePath(x.employee.uniqueId)}?tab=exits`)
            return message
          }}
        />
      )}
    </div>
  )
}

export default ExitDetailsPage
