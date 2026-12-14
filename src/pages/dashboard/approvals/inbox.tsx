import { useState } from "react"
import { Link, useLoaderData, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import { CheckIcon, InboxIcon, UndoIcon } from "lucide-react"
import { toast } from "sonner"

import { FormDialog } from "@/components/form/form-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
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
import { formatDateTime } from "@/lib/format"
import {
  currentStep,
  decideApproval,
  type Approval,
} from "@/services/approvals"

/** Approve, or send back with a reason. */
function DecideDialog({
  approval,
  approve,
  onClose,
  onDone,
}: {
  approval: Approval
  approve: boolean
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const required = !approve && approval.process !== "EMPLOYEE_CHANGE"
  const step = currentStep(approval)
  return (
    <FormDialog
      title={
        approve ? t("approvals.inbox.approve") : t("approvals.inbox.send_back")
      }
      description={t("approvals.inbox.decide_text", {
        what: t(`approvals.processes.${approval.process}`),
        summary: approval.summary,
        step: step?.name ?? "",
      })}
      onClose={onClose}
      onSubmit={async (e) => {
        e.preventDefault()
        if (required && !note.trim()) {
          toast.error(t("approvals.inbox.reason_required"))
          return
        }
        setBusy(true)
        try {
          toast.success(
            await decideApproval(approval, approve, note.trim() || null)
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
      submitLabel={
        approve ? t("approvals.inbox.approve") : t("approvals.inbox.send_back")
      }
    >
      <Field>
        <FieldLabel htmlFor="approval-note">
          {required ? t("approvals.inbox.reason") : t("approvals.inbox.note")}
        </FieldLabel>
        <Textarea
          id="approval-note"
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

/** Everything waiting for the signed-in user's decision, oldest first. */
const ApprovalInboxPage = () => {
  const { t } = useTranslation()
  const approvals = useLoaderData() as Approval[]
  const revalidator = useRevalidator()
  const [open, setOpen] = useState<{
    approval: Approval
    approve: boolean
  } | null>(null)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("approvals.inbox.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("approvals.inbox.subtitle")}
        </p>
      </div>
      <Card>
        <CardContent>
          {approvals.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <InboxIcon />
                </EmptyMedia>
                <EmptyTitle>{t("approvals.inbox.empty")}</EmptyTitle>
                <EmptyDescription>
                  {t("approvals.inbox.empty_text")}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("approvals.inbox.what")}</TableHead>
                  <TableHead>{t("approvals.inbox.employee")}</TableHead>
                  <TableHead>{t("approvals.inbox.step")}</TableHead>
                  <TableHead>{t("approvals.inbox.asked_by")}</TableHead>
                  <TableHead>{t("approvals.inbox.since")}</TableHead>
                  <TableHead className="text-right">
                    {t("rbac.actions")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approvals.map((a) => {
                  const step = currentStep(a)
                  return (
                    <TableRow key={a.uniqueId}>
                      <TableCell className="whitespace-normal">
                        <div className="text-xs text-muted-foreground">
                          {t(`approvals.processes.${a.process}`)}
                        </div>
                        {a.link ? (
                          <Link
                            to={a.link}
                            className="font-medium hover:underline"
                          >
                            {a.summary}
                          </Link>
                        ) : (
                          <span className="font-medium">{a.summary}</span>
                        )}
                      </TableCell>
                      <TableCell>{a.subjectName ?? "—"}</TableCell>
                      <TableCell className="whitespace-normal">
                        {step?.name}
                        {a.steps.length > 1 && (
                          <div className="text-xs text-muted-foreground">
                            {t("approvals.step_of", {
                              step: step?.position,
                              total: a.steps.length,
                            })}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>{a.requestedBy ?? "—"}</TableCell>
                      <TableCell className="tabular-nums">
                        {formatDateTime(a.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2 whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setOpen({ approval: a, approve: false })
                            }
                          >
                            <UndoIcon />
                            {t("approvals.inbox.send_back")}
                          </Button>
                          <Button
                            size="sm"
                            onClick={() =>
                              setOpen({ approval: a, approve: true })
                            }
                          >
                            <CheckIcon />
                            {t("approvals.inbox.approve")}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {open && (
        <DecideDialog
          approval={open.approval}
          approve={open.approve}
          onClose={() => setOpen(null)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
    </div>
  )
}

export default ApprovalInboxPage
