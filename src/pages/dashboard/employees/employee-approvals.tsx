import { useState } from "react"
import {
  Link,
  useLoaderData,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import type { ColumnDef } from "@tanstack/react-table"
import { CheckIcon, XIcon } from "lucide-react"
import { toast } from "sonner"

import { WaitingFor } from "@/components/approval-panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DataTable } from "@/components/ui/data-table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { countryName } from "@/lib/countries"
import { formatCalendarDate, formatDateTime } from "@/lib/format"
import {
  approveChange,
  cancelChange,
  rejectChange,
  type ChangeRequest,
  type ChangeRequestStatus,
} from "@/services/records"
import type { ApprovalsData } from "./loader"
import { employeePath, formatNida, formatTin } from "./utils"

const STATUSES: ChangeRequestStatus[] = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]

const STATUS_VARIANT: Record<
  ChangeRequestStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  PENDING: "secondary",
  APPROVED: "default",
  REJECTED: "destructive",
  CANCELLED: "outline",
}

function useShowValue() {
  const { t, i18n } = useTranslation()
  return (field: string, value: string | null) => {
    if (value === null || value === "") return "—"
    if (field === "nationality") return countryName(value, i18n.language)
    if (field === "dateOfBirth") return formatCalendarDate(value)
    if (field === "nidaNumber") return formatNida(value) ?? value
    if (field === "tin") return formatTin(value) ?? value
    if (field === "pensionScheme") return t(`employees.values.${value}`)
    return value
  }
}

/** Approve or reject with an optional note. */
function DecisionDialog({
  request,
  approve,
  onClose,
  onDone,
}: {
  request: ChangeRequest
  approve: boolean
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const run = approve ? approveChange : rejectChange
      toast.success(await run(request.uniqueId, note.trim() || null))
      onClose()
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>
              {approve
                ? t("employees.approvals.approve_title")
                : t("employees.approvals.reject_title")}
            </DialogTitle>
            <DialogDescription>
              {t("employees.approvals.decision_text", {
                name: request.employee.fullName,
                count: request.changes.length,
              })}
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="decision-note">
              {t("employees.approvals.note")}
            </FieldLabel>
            <Textarea
              id="decision-note"
              value={note}
              maxLength={1000}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("actions.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={busy}
              variant={approve ? "default" : "destructive"}
            >
              {approve
                ? t("employees.approvals.approve")
                : t("employees.approvals.reject")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const EmployeeApprovalsPage = () => {
  const { t } = useTranslation()
  const { requests, status, approvals } = useLoaderData() as ApprovalsData
  // The approval flow says who decides; requests from before flows existed
  // fall back to the permission.
  const decides = (r: ChangeRequest) =>
    r.status === "PENDING" &&
    (approvals[r.uniqueId] ? approvals[r.uniqueId].canDecide : r.canDecide)
  const navigation = useNavigation()
  const revalidator = useRevalidator()
  const [, setParams] = useSearchParams()
  const [decision, setDecision] = useState<{
    request: ChangeRequest
    approve: boolean
  } | null>(null)
  const show = useShowValue()

  function patch(next: Record<string, string>) {
    setParams((prev) => {
      const out = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(next)) {
        if (value) out.set(key, value)
        else out.delete(key)
      }
      return out
    })
  }

  async function withdraw(request: ChangeRequest) {
    try {
      toast.success(await cancelChange(request.uniqueId))
      await revalidator.revalidate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }

  const columns: ColumnDef<ChangeRequest>[] = [
    {
      id: "employee",
      header: t("employees.approvals.employee"),
      cell: ({ row }) => (
        <div>
          <Link
            to={employeePath(row.original.employee.uniqueId)}
            className="font-medium hover:underline"
          >
            {row.original.employee.fullName}
          </Link>
          <div className="font-mono text-xs text-muted-foreground">
            {row.original.employee.employeeNumber}
          </div>
        </div>
      ),
    },
    {
      id: "changes",
      header: t("employees.approvals.changes"),
      cell: ({ row }) => (
        <table className="text-sm">
          <tbody>
            {row.original.changes.map((change) => (
              <tr key={change.field} className="align-top">
                <td className="pr-3 text-muted-foreground">
                  {t(`employees.fields.${change.field}`)}
                </td>
                <td className="pr-2 text-muted-foreground line-through">
                  {show(change.field, change.current)}
                </td>
                <td className="font-medium">
                  {show(change.field, change.requested)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ),
    },
    {
      id: "requested",
      header: t("employees.approvals.requested"),
      cell: ({ row }) => (
        <div>
          <div>{row.original.requestedBy}</div>
          <div className="text-xs text-muted-foreground">
            {formatDateTime(row.original.requestedAt)}
          </div>
        </div>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => {
        const r = row.original
        return (
          <div className="space-y-1">
            <Badge variant={STATUS_VARIANT[r.status]}>
              {t(`employees.approvals.statuses.${r.status}`)}
            </Badge>
            {r.decidedBy && (
              <div className="text-xs text-muted-foreground">
                {r.decidedBy} · {formatDateTime(r.decidedAt)}
              </div>
            )}
            {r.decisionNote && (
              <div className="max-w-56 text-xs whitespace-normal">
                {r.decisionNote}
              </div>
            )}
          </div>
        )
      },
    },
    ...(status === "PENDING"
      ? [
          {
            id: "waiting",
            header: t("approvals.waiting_for"),
            cell: ({ row }) => (
              <WaitingFor approval={approvals[row.original.uniqueId]} />
            ),
          } satisfies ColumnDef<ChangeRequest>,
        ]
      : []),
    {
      id: "actions",
      header: () => <div className="text-right">{t("rbac.actions")}</div>,
      cell: ({ row }) => {
        const r = row.original
        if (r.status !== "PENDING") return null
        return (
          <div className="flex justify-end gap-2 whitespace-nowrap">
            {decides(r) && (
              <>
                <Button
                  size="sm"
                  onClick={() => setDecision({ request: r, approve: true })}
                >
                  <CheckIcon />
                  {t("employees.approvals.approve")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDecision({ request: r, approve: false })}
                >
                  <XIcon />
                  {t("employees.approvals.reject")}
                </Button>
              </>
            )}
            {r.canCancel && !decides(r) && (
              <Button size="sm" variant="ghost" onClick={() => withdraw(r)}>
                {t("employees.approvals.withdraw")}
              </Button>
            )}
          </div>
        )
      },
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("employees.approvals.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("employees.approvals.subtitle")}
        </p>
      </div>
      <Tabs
        value={status}
        onValueChange={(next) =>
          patch({ status: next === "PENDING" ? "" : next, page: "" })
        }
      >
        <TabsList variant="line">
          {STATUSES.map((s) => (
            <TabsTrigger key={s} value={s}>
              {t(`employees.approvals.statuses.${s}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <Card>
        <CardContent>
          <DataTable
            columns={columns}
            data={requests.data}
            total={requests.total}
            page={requests.page}
            pageSize={requests.limit}
            isLoading={navigation.state === "loading"}
            onPageChange={(page) => patch({ page: String(page) })}
            onPageSizeChange={(size) => patch({ limit: String(size) })}
          />
        </CardContent>
      </Card>
      {decision && (
        <DecisionDialog
          request={decision.request}
          approve={decision.approve}
          onClose={() => setDecision(null)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
    </div>
  )
}

export default EmployeeApprovalsPage
