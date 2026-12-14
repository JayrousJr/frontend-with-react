import { Fragment, useState } from "react"
import { Link, useLoaderData, useNavigate, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import {
  ArrowLeftIcon,
  CheckIcon,
  FilePenIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RefreshCwIcon,
  SendIcon,
  SignatureIcon,
} from "lucide-react"

import { ConfirmDialog } from "@/components/form/form-kit"
import { refLabel } from "@/components/form/refs"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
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
import { ApprovalPanel } from "@/components/approval-panel"
import { useApproval } from "@/hooks/use-approval"
import { useAuth } from "@/context/auth-context"
import {
  formatCalendarDate,
  formatCurrency,
  formatDateTime,
} from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { ROUTES } from "@/routes/routeConstants"
import {
  deleteContract,
  type ContractDetail,
  type ContractStep,
} from "@/services/contracts"
import { employeePath } from "../employees/utils"
import { AmendDialog, SignDialog, StepDialog } from "./contract-dialogs"
import { ContractStatusBadge, EndDate, Pay, PayGrade } from "./shared"
import { contractEditPath, contractPath, newContractPath } from "./utils"

type Open =
  | { kind: "step"; step: ContractStep }
  | { kind: "sign" }
  | { kind: "amend" }
  | { kind: "delete" }
  | null

/** Label and value rows, for the terms. */
function Terms({ rows }: { rows: [string, React.ReactNode][] }) {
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

const ContractDetailsPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const contract = useLoaderData() as ContractDetail
  const navigate = useNavigate()
  const revalidator = useRevalidator()
  const [open, setOpen] = useState<Open>(null)
  const canManage = hasPermission(user, PERMISSIONS.CONTRACTS.MANAGE)
  const approval = useApproval("CONTRACT", contract.uniqueId, contract)
  // The approval flow says who decides each step; contracts submitted
  // before flows existed fall back to the permissions.
  const waiting =
    contract.status === "IN_REVIEW" || contract.status === "PENDING_APPROVAL"
  const decides =
    approval === null
      ? contract.canReview || contract.canApprove
      : !!approval?.canDecide
  const c = {
    ...contract,
    canReview: waiting && contract.status === "IN_REVIEW" && decides,
    canApprove: waiting && contract.status === "PENDING_APPROVAL" && decides,
    canReturn:
      waiting &&
      (approval === null ? contract.canReturn : !!approval?.canDecide),
  }

  const refresh = () => void revalidator.revalidate()
  const step = (s: ContractStep) => () => setOpen({ kind: "step", step: s })
  const canRenew =
    canManage &&
    (c.status === "ACTIVE" || c.status === "SIGNED") &&
    c.isLatestVersion

  // The one step that moves the contract on; the rest go in the menu.
  const primary: React.ReactNode = c.canEdit ? (
    <>
      <Button variant="outline" asChild>
        <Link to={contractEditPath(c.uniqueId)}>
          <PencilIcon />
          {t("actions.edit")}
        </Link>
      </Button>
      {c.canSubmit && (
        <Button onClick={step("submit")}>
          <SendIcon />
          {t("contracts.steps.submit.action")}
        </Button>
      )}
    </>
  ) : c.canReview ? (
    <Button onClick={step("review")}>
      <CheckIcon />
      {t("contracts.steps.review.action")}
    </Button>
  ) : c.canApprove ? (
    <Button onClick={step("approve")}>
      <CheckIcon />
      {t("contracts.steps.approve.action")}
    </Button>
  ) : c.canIssue ? (
    <Button onClick={step("issue")}>
      <SendIcon />
      {t("contracts.steps.issue.action")}
    </Button>
  ) : c.canSign ? (
    <Button onClick={() => setOpen({ kind: "sign" })}>
      <SignatureIcon />
      {t("contracts.sign.action")}
    </Button>
  ) : c.canAmend ? (
    <Button variant="outline" onClick={() => setOpen({ kind: "amend" })}>
      <FilePenIcon />
      {t("contracts.amend.action")}
    </Button>
  ) : null

  const menu: { label: string; onSelect: () => void; danger?: boolean }[] = []
  if (c.canReturn) {
    menu.push({
      label: t("contracts.steps.return.action"),
      onSelect: step("return"),
    })
  }
  if (c.canWithdraw) {
    menu.push({
      label: t("contracts.steps.withdraw.action"),
      onSelect: step("withdraw"),
    })
  }
  if (canRenew) {
    menu.push({
      label: t("contracts.renew"),
      onSelect: () =>
        navigate(newContractPath(c.employee.uniqueId, c.uniqueId)),
    })
  }
  if (c.canAmend && primary === null) {
    menu.push({
      label: t("contracts.amend.action"),
      onSelect: () => setOpen({ kind: "amend" }),
    })
  }
  if (c.canCancel) {
    menu.push({
      label: t("contracts.steps.cancel.action"),
      onSelect: step("cancel"),
      danger: true,
    })
  }
  if (c.canEdit) {
    menu.push({
      label: t("contracts.discard"),
      onSelect: () => setOpen({ kind: "delete" }),
      danger: true,
    })
  }

  // Why a draft came back, when it did.
  const last = c.history.at(-1)
  const returned =
    c.status === "DRAFT" && last?.action === "RETURNED" ? last : null

  const trail: [string, string | null, string | null][] = [
    [t("contracts.trail.prepared"), c.preparedBy, c.preparedAt],
    [t("contracts.trail.submitted"), null, c.submittedAt],
    [t("contracts.trail.reviewed"), c.reviewedBy, c.reviewedAt],
    [t("contracts.trail.approved"), c.approvedBy, c.approvedAt],
    [t("contracts.trail.issued"), c.issuedBy, c.issuedAt],
  ]

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-2" asChild>
          <Link to={ROUTES.CONTRACTS}>
            <ArrowLeftIcon />
            {t("contracts.title")}
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-2xl font-semibold tracking-tight">
                {c.contractNumber}
              </h1>
              {c.version > 1 && (
                <Badge variant="outline">
                  {t("contracts.version", { version: c.version })}
                </Badge>
              )}
              <ContractStatusBadge status={c.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              <Link
                to={employeePath(c.employee.uniqueId)}
                className="font-medium text-foreground hover:underline"
              >
                {c.employee.fullName}
              </Link>{" "}
              · {c.employee.employeeNumber} · {c.position.name} ·{" "}
              {refLabel(c.orgUnit)}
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
          <RefreshCwIcon />
          <AlertTitle>
            {t("contracts.returned_by", {
              name: returned.actor ?? "—",
              date: formatDateTime(returned.at),
            })}
          </AlertTitle>
          <AlertDescription>{returned.note}</AlertDescription>
        </Alert>
      )}
      {c.amendmentReason && (
        <Alert>
          <FilePenIcon />
          <AlertTitle>
            {t("contracts.amendment_of", { version: c.version - 1 })}
          </AlertTitle>
          <AlertDescription>{c.amendmentReason}</AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("contracts.sections.terms")}</CardTitle>
            <CardDescription>
              {c.status === "DRAFT"
                ? t("contracts.sections.terms_draft")
                : t("contracts.sections.terms_frozen")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Terms
              rows={[
                [t("contracts.fields.employerName"), c.employerName],
                [
                  t("contracts.fields.contractType"),
                  t(`employees.values.${c.contractType}`),
                ],
                [
                  t("contracts.fields.position"),
                  `${c.position.name} · ${refLabel(c.orgUnit)}`,
                ],
                [
                  t("contracts.fields.startDate"),
                  formatCalendarDate(c.startDate),
                ],
                [
                  t("contracts.fields.endDate"),
                  <EndDate endDate={c.endDate} daysToExpiry={c.daysToExpiry} />,
                ],
                [
                  t("contracts.fields.basicSalary"),
                  <Pay
                    amount={c.basicSalary}
                    currency={c.currency}
                    frequency={c.payFrequency}
                  />,
                ],
                [
                  t("contracts.fields.salaryGrade"),
                  <PayGrade grade={c.salaryGrade} step={c.salaryStep} />,
                ],
                [
                  t("contracts.fields.weeklyHours"),
                  c.weeklyHours
                    ? t("contracts.hours", { count: Number(c.weeklyHours) })
                    : null,
                ],
                [t("contracts.fields.workingSchedule"), c.workingSchedule],
                [
                  t("contracts.fields.probationMonths"),
                  c.probationMonths === null
                    ? null
                    : c.probationMonths === 0
                      ? t("contracts.no_probation")
                      : t("contracts.months", { count: c.probationMonths }),
                ],
                [
                  t("contracts.fields.noticePeriodDays"),
                  c.noticePeriodDays === null
                    ? null
                    : t("contracts.days", { count: c.noticePeriodDays }),
                ],
                [
                  t("contracts.fields.governingFramework"),
                  c.governingFramework,
                ],
                [
                  t("contracts.fields.otherTerms"),
                  c.otherTerms ? (
                    <span className="whitespace-pre-wrap">{c.otherTerms}</span>
                  ) : null,
                ],
              ]}
            />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("contracts.sections.allowances")}</CardTitle>
            </CardHeader>
            <CardContent>
              {c.allowances.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("contracts.no_allowances")}
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("contracts.fields.allowance")}</TableHead>
                      <TableHead className="text-right">
                        {t("contracts.fields.amount")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {c.allowances.map((a, i) => (
                      <TableRow key={i}>
                        <TableCell className="whitespace-normal">
                          <div>{a.name}</div>
                          {a.component && (
                            <div className="text-xs text-muted-foreground">
                              {t("contracts.paid_as", {
                                name: a.component.name,
                              })}
                            </div>
                          )}
                          {a.note && (
                            <div className="text-xs text-muted-foreground">
                              {a.note}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {a.amount === null ? (
                            <span className="text-muted-foreground">
                              {t("contracts.in_kind")}
                            </span>
                          ) : (
                            formatCurrency(a.amount, c.currency)
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("contracts.sections.approval")}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableBody>
                  {trail.map(([label, who, when]) => (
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
                      {t("contracts.trail.signed")}
                    </TableCell>
                    <TableCell>
                      {c.document ? (
                        <Link
                          to={`${employeePath(c.employee.uniqueId)}?tab=documents`}
                          className="hover:underline"
                        >
                          {c.document.title}
                        </Link>
                      ) : c.signedOn ? (
                        <span className="text-muted-foreground">
                          {t("contracts.no_copy")}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                      {c.signedOn ? formatCalendarDate(c.signedOn) : ""}
                    </TableCell>
                  </TableRow>
                  {c.endedOn && (
                    <TableRow>
                      <TableCell className="text-muted-foreground">
                        {t("contracts.trail.ended")}
                      </TableCell>
                      <TableCell>
                        {c.endNote === "SEPARATION"
                          ? t("contracts.ended_by_separation")
                          : (c.endNote ?? "")}
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                        {formatCalendarDate(c.endedOn)}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>

      {c.versions.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("contracts.sections.versions")}</CardTitle>
            <CardDescription>
              {t("contracts.sections.versions_text")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("contracts.fields.version")}</TableHead>
                  <TableHead>{t("contracts.fields.startDate")}</TableHead>
                  <TableHead>{t("contracts.fields.amendmentReason")}</TableHead>
                  <TableHead>{t("rbac.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {c.versions.map((v) => (
                  <TableRow
                    key={v.uniqueId}
                    className={
                      v.uniqueId === c.uniqueId
                        ? "bg-muted/50"
                        : "cursor-pointer"
                    }
                    onClick={() =>
                      v.uniqueId !== c.uniqueId &&
                      navigate(contractPath(v.uniqueId))
                    }
                  >
                    <TableCell className="font-mono text-xs">
                      v{v.version}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatCalendarDate(v.startDate)}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {v.amendmentReason ?? (
                        <span className="text-muted-foreground">
                          {t("contracts.original")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <ContractStatusBadge status={v.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <ApprovalPanel approval={approval} />

      <Card>
        <CardHeader>
          <CardTitle>{t("contracts.sections.history")}</CardTitle>
          <CardDescription>
            {t("contracts.sections.history_text")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("contracts.fields.when")}</TableHead>
                <TableHead>{t("contracts.fields.step")}</TableHead>
                <TableHead>{t("contracts.fields.by")}</TableHead>
                <TableHead>{t("contracts.fields.note")}</TableHead>
                <TableHead>{t("rbac.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...c.history].reverse().map((h, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs tabular-nums">
                    {formatDateTime(h.at)}
                  </TableCell>
                  <TableCell>{t(`contracts.actions.${h.action}`)}</TableCell>
                  <TableCell>
                    {h.actor ?? (
                      <span className="text-muted-foreground">
                        {t("contracts.system")}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-80 whitespace-normal">
                    {h.note === "SEPARATION"
                      ? t("contracts.ended_by_separation")
                      : (h.note ?? "")}
                  </TableCell>
                  <TableCell>
                    <ContractStatusBadge status={h.toStatus} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {open?.kind === "step" && (
        <StepDialog
          contract={c}
          step={open.step}
          onClose={() => setOpen(null)}
          onDone={refresh}
        />
      )}
      {open?.kind === "sign" && (
        <SignDialog
          contract={c}
          onClose={() => setOpen(null)}
          onDone={refresh}
        />
      )}
      {open?.kind === "amend" && (
        <AmendDialog
          contract={c}
          onClose={() => setOpen(null)}
          onDone={(uid) => navigate(contractEditPath(uid))}
        />
      )}
      {open?.kind === "delete" && (
        <ConfirmDialog
          title={t("contracts.discard_title")}
          description={t("contracts.discard_text", {
            number: c.contractNumber,
          })}
          confirmLabel={t("contracts.discard")}
          onClose={() => setOpen(null)}
          onConfirm={async () => {
            const message = await deleteContract(c.uniqueId)
            navigate(
              c.version > 1 && c.versions[1]
                ? contractPath(c.versions[1].uniqueId)
                : `${employeePath(c.employee.uniqueId)}?tab=contracts`
            )
            return message
          }}
        />
      )}
    </div>
  )
}

export default ContractDetailsPage
