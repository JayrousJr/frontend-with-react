import { useState } from "react"
import {
  useLoaderData,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from "react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import type { ColumnDef } from "@tanstack/react-table"
import { PaperclipIcon, PlusIcon } from "lucide-react"

import { WaitingFor } from "@/components/approval-panel"
import { FileUpload } from "@/components/file-upload"
import { FormDialog } from "@/components/form/form-kit"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAuth } from "@/context/auth-context"
import { formatCalendarDate } from "@/lib/format"
import { uploadLeaveDocument, type LeaveRequest } from "@/services/leave"
import { cancelMyLeave } from "@/services/me"
import { LeaveRequestDialog } from "../leave/request-dialog"
import { LeaveDates, LeaveStatusBadge } from "../leave/shared"
import { days } from "../leave/utils"
import type { MyLeaveData } from "./loader"

const MAX_FILE_SIZE = 10 * 1024 * 1024
const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp"

type Open =
  | { kind: "apply" }
  | { kind: "withdraw"; request: LeaveRequest }
  | { kind: "document"; request: LeaveRequest }
  | null

const MyLeavePage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { balances, requests, approvals } = useLoaderData() as MyLeaveData
  const navigation = useNavigation()
  const revalidator = useRevalidator()
  const [, setSearchParams] = useSearchParams()
  const [open, setOpen] = useState<Open>(null)
  const [busy, setBusy] = useState(false)
  const refresh = () => void revalidator.revalidate()

  function setParams(patch: Record<string, string>) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })
  }

  async function withdraw(request: LeaveRequest) {
    setBusy(true)
    try {
      toast.success(await cancelMyLeave(request.uniqueId))
      setOpen(null)
      refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }

  const num = "text-right tabular-nums"
  const columns: ColumnDef<LeaveRequest>[] = [
    {
      id: "type",
      header: t("leave.fields.type"),
      cell: ({ row }) => (
        <div>
          <div className="font-medium">{row.original.leaveType.name}</div>
          <div className="font-mono text-xs text-muted-foreground">
            {row.original.number}
          </div>
        </div>
      ),
    },
    {
      id: "dates",
      header: t("me.leave.dates"),
      cell: ({ row }) => <LeaveDates request={row.original} />,
    },
    {
      id: "days",
      header: () => <div className={num}>{t("me.leave.days")}</div>,
      cell: ({ row }) => <div className={num}>{days(row.original.days)}</div>,
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => (
        <div className="space-y-1">
          <LeaveStatusBadge status={row.original.status} />
          {row.original.decisionNote && (
            <div className="max-w-56 text-xs text-muted-foreground">
              {row.original.decisionNote}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "waiting",
      header: t("approvals.waiting_for"),
      cell: ({ row }) => (
        <WaitingFor approval={approvals[row.original.uniqueId]} />
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const r = row.original
        const live = r.status === "PENDING" || r.status === "APPROVED"
        return (
          <div className="flex justify-end gap-1">
            {r.documentRequired && !r.document && live && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpen({ kind: "document", request: r })}
              >
                <PaperclipIcon />
                {t("me.leave.attach")}
              </Button>
            )}
            {r.canCancel && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setOpen({ kind: "withdraw", request: r })}
              >
                {t("me.leave.withdraw")}
              </Button>
            )}
          </div>
        )
      },
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("me.leave.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("me.leave.subtitle")}
          </p>
        </div>
        <Button
          onClick={() => setOpen({ kind: "apply" })}
          disabled={balances.length === 0}
        >
          <PlusIcon />
          {t("me.leave.apply")}
        </Button>
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-medium">{t("leave.balance.title")}</h2>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("leave.fields.type")}</TableHead>
                <TableHead>{t("leave.balance.cycle")}</TableHead>
                <TableHead className="text-right">
                  {t("leave.balance.entitlement")}
                </TableHead>
                <TableHead className="text-right">
                  {t("leave.balance.taken")}
                </TableHead>
                <TableHead className="text-right">
                  {t("leave.balance.pending")}
                </TableHead>
                <TableHead className="text-right">
                  {t("leave.balance.available")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {balances.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-6 text-center text-muted-foreground"
                  >
                    {t("leave.balance.none")}
                  </TableCell>
                </TableRow>
              )}
              {balances.map((b) => (
                <TableRow key={b.leaveType.uniqueId}>
                  <TableCell className="font-medium">
                    {b.leaveType.name}
                    {b.eligibleFrom && (
                      <div className="text-xs font-normal text-muted-foreground">
                        {t("leave.balance.eligible_from", {
                          date: formatCalendarDate(b.eligibleFrom),
                        })}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {b.cycleStart
                      ? `${formatCalendarDate(b.cycleStart)} – ${formatCalendarDate(b.cycleEnd)}`
                      : t("leave.balance.per_request")}
                  </TableCell>
                  <TableCell className={num}>
                    {b.entitlement === null
                      ? t("leave.types.no_limit")
                      : days(b.entitlement)}
                  </TableCell>
                  <TableCell className={num}>{days(b.taken)}</TableCell>
                  <TableCell className={num}>{days(b.pending)}</TableCell>
                  <TableCell className={`${num} font-medium`}>
                    {b.tracked ? days(b.available) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-medium">{t("me.leave.requests")}</h2>
        <DataTable
          columns={columns}
          data={requests.data}
          total={requests.total}
          page={requests.page}
          pageSize={requests.limit}
          isLoading={navigation.state === "loading"}
          onPageChange={(page) => setParams({ page: String(page) })}
          onPageSizeChange={(size) => setParams({ limit: String(size) })}
        />
      </section>

      {open?.kind === "apply" && user?.employeeUniqueId && (
        <LeaveRequestDialog
          mine
          types={balances.map((b) => ({
            uniqueId: b.leaveType.uniqueId,
            name: b.leaveType.name,
            isActive: true,
          }))}
          employee={{
            uniqueId: user.employeeUniqueId,
            fullName: `${user.firstName} ${user.lastName}`,
          }}
          onClose={() => setOpen(null)}
          onSaved={refresh}
        />
      )}
      {open?.kind === "withdraw" && (
        <FormDialog
          title={t("me.leave.withdraw_title")}
          description={`${open.request.leaveType.name}, ${formatCalendarDate(open.request.startDate)}`}
          onClose={() => setOpen(null)}
          onSubmit={(e) => {
            e.preventDefault()
            void withdraw(open.request)
          }}
          isSubmitting={busy}
          submitLabel={t("me.leave.withdraw")}
        >
          <p className="text-sm">{t("me.leave.withdraw_text")}</p>
        </FormDialog>
      )}
      {open?.kind === "document" && (
        <FormDialog
          title={t("me.leave.attach_title")}
          description={`${open.request.leaveType.name}, ${formatCalendarDate(open.request.startDate)}`}
          onClose={() => setOpen(null)}
          onSubmit={(e) => e.preventDefault()}
          isSubmitting={false}
          hideSubmit
        >
          <FileUpload
            accept={ACCEPT}
            maxSize={MAX_FILE_SIZE}
            description={t("leave.document.hint")}
            onUpload={async (file, options) => {
              const message = await uploadLeaveDocument(
                open.request.uniqueId,
                file,
                options
              )
              toast.success(message)
              setOpen(null)
              refresh()
            }}
          />
        </FormDialog>
      )}
    </div>
  )
}

export default MyLeavePage
