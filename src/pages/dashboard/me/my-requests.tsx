import { useState } from "react"
import { Link, useLoaderData, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import type { ColumnDef } from "@tanstack/react-table"

import { WaitingFor } from "@/components/approval-panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { formatCalendarDate, formatDateTime } from "@/lib/format"
import { ROUTES } from "@/routes/routeConstants"
import { cancelMyLeave, cancelMyProfileChange } from "@/services/me"
import { LeaveStatusBadge } from "../leave/shared"
import { days } from "../leave/utils"
import type { MyRequestsData } from "./loader"

type Item = {
  uniqueId: string
  kind: "LEAVE" | "PROFILE"
  title: string
  detail: string
  status: string
  sentAt: string
  note: string | null
  canCancel: boolean
}

/** Leave and profile changes the employee asked for, newest first. */
const MyRequestsPage = () => {
  const { t } = useTranslation()
  const { leave, profile, approvals } = useLoaderData() as MyRequestsData
  const revalidator = useRevalidator()
  const [busy, setBusy] = useState<string | null>(null)

  const items: Item[] = [
    ...leave.map((r): Item => ({
      uniqueId: r.uniqueId,
      kind: "LEAVE",
      title: r.leaveType.name,
      detail: `${formatCalendarDate(r.startDate)} – ${formatCalendarDate(r.endDate)} · ${t("me.requests.days", { days: days(r.days) })}`,
      status: r.status,
      sentAt: r.createdAt,
      note: r.decisionNote,
      canCancel: r.canCancel,
    })),
    ...profile.changeRequests.map((r): Item => ({
      uniqueId: r.uniqueId,
      kind: "PROFILE",
      title: t("me.requests.profile_change"),
      detail: r.changes.map((c) => t(`employees.fields.${c.field}`)).join(", "),
      status: r.status,
      sentAt: r.requestedAt,
      note: r.decisionNote,
      canCancel: r.canCancel,
    })),
  ].sort((a, b) => b.sentAt.localeCompare(a.sentAt))

  async function withdraw(item: Item) {
    setBusy(item.uniqueId)
    try {
      toast.success(
        item.kind === "LEAVE"
          ? await cancelMyLeave(item.uniqueId)
          : await cancelMyProfileChange(item.uniqueId)
      )
      await revalidator.revalidate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(null)
    }
  }

  const columns: ColumnDef<Item>[] = [
    {
      id: "request",
      header: t("me.requests.request"),
      cell: ({ row }) => (
        <div className="max-w-md">
          <div className="font-medium">{row.original.title}</div>
          <div className="text-xs whitespace-normal text-muted-foreground">
            {row.original.detail}
          </div>
        </div>
      ),
    },
    {
      id: "sent",
      header: t("me.requests.sent"),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatDateTime(row.original.sentAt)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => (
        <div className="space-y-1">
          {row.original.kind === "LEAVE" ? (
            <LeaveStatusBadge
              status={
                row.original.status as Parameters<
                  typeof LeaveStatusBadge
                >[0]["status"]
              }
            />
          ) : (
            <Badge variant="outline">
              {t(`employees.approvals.statuses.${row.original.status}`)}
            </Badge>
          )}
          {row.original.note && (
            <div className="max-w-56 text-xs whitespace-normal text-muted-foreground">
              {row.original.note}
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
      cell: ({ row }) =>
        row.original.canCancel ? (
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="ghost"
              disabled={busy === row.original.uniqueId}
              onClick={() => void withdraw(row.original)}
            >
              {t("me.leave.withdraw")}
            </Button>
          </div>
        ) : null,
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("me.requests.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("me.requests.subtitle")}{" "}
          <Link to={ROUTES.MY_LEAVE} className="underline">
            {t("me.leave.title")}
          </Link>
          {" · "}
          <Link to={ROUTES.MY_PROFILE} className="underline">
            {t("me.profile.title")}
          </Link>
        </p>
      </div>
      <DataTable
        columns={columns}
        data={items}
        total={items.length}
        page={1}
        pageSize={Math.max(items.length, 10)}
        onPageChange={() => {}}
        onPageSizeChange={() => {}}
      />
    </div>
  )
}

export default MyRequestsPage
