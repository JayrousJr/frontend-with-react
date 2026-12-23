import { useState } from "react"
import { Link, useLoaderData, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import {
  ArrowLeftIcon,
  BadgeCheckIcon,
  BanIcon,
  CheckIcon,
  FileTextIcon,
  PencilIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { ApprovalPanel } from "@/components/approval-panel"
import { FileUpload } from "@/components/file-upload"
import { ConfirmDialog, FormDialog } from "@/components/form/form-kit"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/context/auth-context"
import { useApproval } from "@/hooks/use-approval"
import {
  formatCalendarDate,
  formatCurrency,
  formatDateTime,
  formatFileSize,
} from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { ROUTES } from "@/routes/routeConstants"
import {
  fetchLeaveTypes,
  openLeaveDocument,
  removeLeaveDocument,
  runLeaveStep,
  uploadLeaveDocument,
  verifyLeaveDocument,
  type LeaveRequest,
  type LeaveStep,
  type LeaveType,
} from "@/services/leave"
import { employeePath } from "../employees/utils"
import { LeaveRequestDialog } from "./request-dialog"
import { LeaveDates, LeaveStatusBadge } from "./shared"
import { days } from "./utils"

const MAX_FILE_SIZE = 10 * 1024 * 1024
const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp"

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

/** Approve, reject or cancel, with a note; rejecting and cancelling approved leave need one. */
function StepDialog({
  request,
  step,
  onClose,
  onDone,
}: {
  request: LeaveRequest
  step: LeaveStep
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const required =
    step === "reject" || (step === "cancel" && request.status === "APPROVED")
  return (
    <FormDialog
      title={t(`leave.steps.${step}.title`)}
      description={t(`leave.steps.${step}.text`, {
        name: request.employee.fullName,
        days: days(request.days),
      })}
      onClose={onClose}
      onSubmit={async (e) => {
        e.preventDefault()
        if (required && !note.trim()) {
          toast.error(t("leave.steps.note_required"))
          return
        }
        setBusy(true)
        try {
          toast.success(
            await runLeaveStep(step, request.uniqueId, note.trim() || null)
          )
          onClose()
          onDone()
        } catch (err) {
          toast.error(err instanceof Error ? err.message : t("general_error"))
        } finally {
          setBusy(false)
        }
      }}
      isSubmitting={busy}
      submitLabel={t(`leave.steps.${step}.action`)}
    >
      <Field>
        <FieldLabel htmlFor="leave-step-note">
          {required ? t("leave.steps.reason") : t("leave.steps.note")}
        </FieldLabel>
        <Textarea
          id="leave-step-note"
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

type Open =
  | { kind: "step"; step: LeaveStep }
  | { kind: "edit"; types: LeaveType[] }
  | { kind: "remove-document" }
  | null

const LeaveRequestPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const r = useLoaderData() as LeaveRequest
  const revalidator = useRevalidator()
  const [open, setOpen] = useState<Open>(null)
  const refresh = () => void revalidator.revalidate()
  const canManage = hasPermission(user, PERMISSIONS.LEAVE.MANAGE)
  const canApprove = hasPermission(user, PERMISSIONS.LEAVE.APPROVE)
  const open_ = r.status === "PENDING" || r.status === "APPROVED"
  const approval = useApproval("LEAVE_REQUEST", r.uniqueId, r)
  // The approval flow says who decides; requests from before flows existed
  // fall back to the permission.
  const canDecide =
    r.status === "PENDING" &&
    (approval === null ? r.canDecide : !!approval?.canDecide)

  async function edit() {
    try {
      setOpen({ kind: "edit", types: await fetchLeaveTypes() })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }

  async function verify() {
    try {
      toast.success(await verifyLeaveDocument(r.uniqueId))
      refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }

  const pay =
    r.payPercent === null
      ? t("leave.pay.on_approval")
      : r.reducedFrom
        ? t("leave.pay.reduced", {
            percent: days(r.payPercent),
            reduced: days(r.reducedPercent),
            from: formatCalendarDate(r.reducedFrom),
          })
        : t("leave.pay.flat", { percent: days(r.payPercent) })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" className="-ml-2" asChild>
            <Link to={ROUTES.LEAVE}>
              <ArrowLeftIcon />
              {t("leave.title")}
            </Link>
          </Button>
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight">
            {r.leaveType.name}
            <LeaveStatusBadge status={r.status} />
          </h1>
          <p className="text-sm text-muted-foreground">
            <Link
              to={employeePath(r.employee.uniqueId)}
              className="font-medium text-foreground hover:underline"
            >
              {r.employee.fullName}
            </Link>{" "}
            · {r.employee.employeeNumber} ·{" "}
            <span className="font-mono">{r.number}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {r.canEdit && (
            <Button variant="outline" onClick={() => void edit()}>
              <PencilIcon />
              {t("actions.edit")}
            </Button>
          )}
          {r.canCancel && (
            <Button
              variant="outline"
              onClick={() => setOpen({ kind: "step", step: "cancel" })}
            >
              <BanIcon />
              {t("leave.steps.cancel.action")}
            </Button>
          )}
          {canDecide && (
            <>
              <Button
                variant="outline"
                onClick={() => setOpen({ kind: "step", step: "reject" })}
              >
                <XIcon />
                {t("leave.steps.reject.action")}
              </Button>
              <Button
                onClick={() => setOpen({ kind: "step", step: "approve" })}
              >
                <CheckIcon />
                {t("leave.steps.approve.action")}
              </Button>
            </>
          )}
        </div>
      </div>

      {r.status === "PENDING" &&
        approval === null &&
        !r.canDecide &&
        canApprove && (
          <Alert>
            <AlertDescription>{t("leave.own_request")}</AlertDescription>
          </Alert>
        )}
      {r.status === "PENDING" && r.documentRequired && !r.document && (
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <AlertDescription>{t("leave.document.needed")}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Card className="gap-3">
          <CardHeader>
            <CardTitle>{t("leave.details")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Facts
              rows={[
                [t("leave.fields.dates"), <LeaveDates request={r} />],
                [t("leave.fields.days"), days(r.days)],
                [t("leave.fields.pay"), pay],
                [
                  t("leave.fields.position"),
                  [r.positionTitle, r.unitName].filter(Boolean).join(" · ") ||
                    null,
                ],
                [t("leave.fields.reason"), r.reason],
                [
                  t("leave.fields.preparedBy"),
                  r.preparedBy
                    ? `${r.preparedBy} · ${formatDateTime(r.createdAt)}`
                    : formatDateTime(r.createdAt),
                ],
                [
                  t("leave.fields.decidedBy"),
                  r.decidedBy
                    ? `${r.decidedBy} · ${formatDateTime(r.decidedAt)}`
                    : null,
                ],
                [t("leave.fields.decisionNote"), r.decisionNote],
                [
                  t("leave.request.fare"),
                  r.fareOutcome
                    ? t(`leave.request.fare_${r.fareOutcome}`, {
                        amount: formatCurrency(r.fareAmount),
                        route: r.fareRoute ?? "",
                      })
                    : null,
                ],
              ]}
            />
          </CardContent>
        </Card>

        <Card className="gap-3">
          <CardHeader>
            <CardTitle>{t("leave.document.title")}</CardTitle>
            <CardDescription>
              {r.documentRequired
                ? t("leave.document.required")
                : t("leave.document.optional")}
            </CardDescription>
            {r.document && r.status === "PENDING" && canManage && (
              <CardAction>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t("leave.document.remove")}
                  onClick={() => setOpen({ kind: "remove-document" })}
                >
                  <Trash2Icon />
                </Button>
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {r.document ? (
              <>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 rounded-md border p-3 text-left hover:bg-muted"
                  onClick={() =>
                    void openLeaveDocument(r.uniqueId, r.document!).catch(() =>
                      toast.error(t("general_error"))
                    )
                  }
                >
                  <FileTextIcon className="size-5 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {r.document.filename}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatFileSize(r.document.size)}
                    </span>
                  </span>
                </button>
                {r.document.verifiedBy ? (
                  <p className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
                    <BadgeCheckIcon className="size-4" />
                    {t("leave.document.verified", {
                      name: r.document.verifiedBy,
                      at: formatDateTime(r.document.verifiedAt),
                    })}
                  </p>
                ) : (
                  canApprove &&
                  open_ && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void verify()}
                    >
                      <BadgeCheckIcon />
                      {t("leave.document.verify")}
                    </Button>
                  )
                )}
              </>
            ) : canManage && open_ ? (
              <FileUpload
                accept={ACCEPT}
                maxSize={MAX_FILE_SIZE}
                description={t("leave.document.hint")}
                onUpload={async (file, options) => {
                  const message = await uploadLeaveDocument(
                    r.uniqueId,
                    file,
                    options
                  )
                  toast.success(message)
                  refresh()
                }}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("leave.document.none")}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <ApprovalPanel approval={approval} />

      <Card className="gap-3">
        <CardHeader>
          <CardTitle>{t("leave.history.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("leave.history.when")}</TableHead>
                <TableHead>{t("leave.history.action")}</TableHead>
                <TableHead>{t("leave.history.by")}</TableHead>
                <TableHead>{t("leave.history.note")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {r.history.map((h, i) => (
                <TableRow key={i}>
                  <TableCell className="tabular-nums">
                    {formatDateTime(h.createdAt)}
                  </TableCell>
                  <TableCell>{t(`leave.actions.${h.action}`)}</TableCell>
                  <TableCell>{h.actor ?? "—"}</TableCell>
                  <TableCell className="whitespace-normal">
                    {h.note ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {open?.kind === "step" && (
        <StepDialog
          request={r}
          step={open.step}
          onClose={() => setOpen(null)}
          onDone={refresh}
        />
      )}
      {open?.kind === "edit" && (
        <LeaveRequestDialog
          types={open.types}
          request={r}
          onClose={() => setOpen(null)}
          onSaved={refresh}
        />
      )}
      {open?.kind === "remove-document" && (
        <ConfirmDialog
          title={t("leave.document.remove")}
          description={t("leave.document.remove_text")}
          confirmLabel={t("leave.document.remove")}
          onClose={() => setOpen(null)}
          onConfirm={async () => {
            const message = await removeLeaveDocument(r.uniqueId)
            refresh()
            return message
          }}
        />
      )}
    </div>
  )
}

export default LeaveRequestPage
