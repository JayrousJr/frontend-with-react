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
import { toast } from "sonner"

import { WaitingFor } from "@/components/approval-panel"
import { FormDialog } from "@/components/form/form-kit"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { Field, FieldLabel } from "@/components/ui/field"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/context/auth-context"
import { formatCalendarDate, formatDateTime } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import {
  SWAP_STATUSES,
  approveShiftSwap,
  cancelShiftSwap,
  rejectShiftSwap,
  type RosterShift,
  type ShiftSwap,
} from "@/services/shifts"
import { SWAP_VIEWS, type SwapsData } from "./loader"
import { ShiftChip, SwapStatusBadge } from "./shared"
import { rosterPath } from "./utils"

type Step = "approve" | "reject" | "cancel"

function ShiftLine({ shift }: { shift: RosterShift }) {
  return (
    <span className="flex items-center gap-2">
      <ShiftChip type={shift.shiftType} />
      <span className="tabular-nums">{formatCalendarDate(shift.date)}</span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {shift.startTime}–{shift.endTime}
      </span>
    </span>
  )
}

function StepDialog({
  swap,
  step,
  onClose,
  onDone,
}: {
  swap: ShiftSwap
  step: Step
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const required = step === "reject"
  return (
    <FormDialog
      title={t(`shifts.swap_steps.${step}.title`)}
      description={t(`shifts.swap_steps.${step}.text`, {
        from: swap.fromEmployee.fullName,
        to: swap.toEmployee.fullName,
      })}
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t(`shifts.swap_steps.${step}.action`)}
      onSubmit={async (e) => {
        e.preventDefault()
        if (required && !note.trim()) {
          toast.error(t("shifts.note_required"))
          return
        }
        setBusy(true)
        try {
          const message =
            step === "approve"
              ? await approveShiftSwap(swap.uniqueId, note.trim())
              : step === "reject"
                ? await rejectShiftSwap(swap.uniqueId, note.trim())
                : await cancelShiftSwap(swap.uniqueId)
          toast.success(message)
          onClose()
          onDone()
        } catch (err) {
          toast.error(err instanceof Error ? err.message : t("general_error"))
        } finally {
          setBusy(false)
        }
      }}
    >
      {step !== "cancel" && (
        <Field>
          <FieldLabel htmlFor="swap-note">
            {required ? t("shifts.reason") : t("shifts.note")}
          </FieldLabel>
          <Textarea
            id="swap-note"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      )}
    </FormDialog>
  )
}

const SwapsPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { view, swaps, approvals } = useLoaderData() as SwapsData
  const navigation = useNavigation()
  const revalidator = useRevalidator()
  const [params, setSearchParams] = useSearchParams()
  const [open, setOpen] = useState<{ swap: ShiftSwap; step: Step } | null>(null)
  const canApprove = hasPermission(user, PERMISSIONS.SHIFTS.APPROVE)
  // The approval flow says who decides; swaps from before flows existed
  // fall back to the permission.
  const decides = (s: ShiftSwap) =>
    s.status === "PENDING" &&
    (approvals[s.uniqueId] ? approvals[s.uniqueId].canDecide : s.canDecide)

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

  const columns: ColumnDef<ShiftSwap>[] = [
    {
      id: "kind",
      header: t("shifts.swap.kind"),
      cell: ({ row }) => t(`shifts.swap_kinds.${row.original.kind}`),
    },
    {
      id: "from",
      header: t("shifts.swap.from"),
      cell: ({ row }) => (
        <div className="space-y-1">
          <div className="font-medium">
            {row.original.fromEmployee.fullName}
          </div>
          <ShiftLine shift={row.original.shift} />
        </div>
      ),
    },
    {
      id: "to",
      header: t("shifts.swap.to"),
      cell: ({ row }) => (
        <div className="space-y-1">
          <div className="font-medium">{row.original.toEmployee.fullName}</div>
          {row.original.otherShift && (
            <ShiftLine shift={row.original.otherShift} />
          )}
        </div>
      ),
    },
    {
      id: "roster",
      header: t("shifts.swap.roster"),
      cell: ({ row }) => (
        <Link
          to={rosterPath(row.original.shift.rosterUniqueId)}
          className="hover:underline"
        >
          {row.original.shift.orgUnitName}
        </Link>
      ),
    },
    {
      id: "reason",
      header: t("shifts.swap.reason"),
      cell: ({ row }) => (
        <div className="max-w-64 space-y-1">
          <div className="line-clamp-2">{row.original.reason}</div>
          <div className="text-xs text-muted-foreground">
            {row.original.requestedBy ?? "—"} ·{" "}
            {formatDateTime(row.original.createdAt)}
          </div>
          {row.original.decisionNote && (
            <div className="text-xs text-muted-foreground">
              {row.original.decidedBy}: {row.original.decisionNote}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "status",
      header: t("rbac.status"),
      cell: ({ row }) => <SwapStatusBadge status={row.original.status} />,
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
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          {decides(row.original) && (
            <>
              <Button
                size="sm"
                onClick={() => setOpen({ swap: row.original, step: "approve" })}
              >
                {t("shifts.swap_steps.approve.action")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpen({ swap: row.original, step: "reject" })}
              >
                {t("shifts.swap_steps.reject.action")}
              </Button>
            </>
          )}
          {row.original.canCancel && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setOpen({ swap: row.original, step: "cancel" })}
            >
              {t("shifts.swap_steps.cancel.action")}
            </Button>
          )}
        </div>
      ),
    },
  ]

  const views = SWAP_VIEWS.filter((v) => v !== "awaiting" || canApprove)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("shifts.swaps.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("shifts.swaps.subtitle")}
        </p>
      </div>

      <Tabs
        value={view}
        onValueChange={(next) =>
          setParams({ view: next === "all" ? "" : next, page: "", status: "" })
        }
      >
        <TabsList variant="line">
          {views.map((v) => (
            <TabsTrigger key={v} value={v}>
              {t(`shifts.swaps.views.${v}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <DataTable
        columns={columns}
        data={swaps.data}
        total={swaps.total}
        page={swaps.page}
        pageSize={swaps.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
        filters={
          view === "all"
            ? [
                {
                  key: "status",
                  label: t("rbac.status"),
                  options: SWAP_STATUSES.map((value) => ({
                    value,
                    label: t(`shifts.swap_statuses.${value}`),
                  })),
                },
              ]
            : []
        }
        activeFilters={{ status: params.get("status") ?? "" }}
        onFilterChange={(key, value) => setParams({ [key]: value, page: "" })}
        onClearFilters={() => setParams({ status: "", page: "" })}
      />

      {open && (
        <StepDialog
          swap={open.swap}
          step={open.step}
          onClose={() => setOpen(null)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
    </div>
  )
}

export default SwapsPage
