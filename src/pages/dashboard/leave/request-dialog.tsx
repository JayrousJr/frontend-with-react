import { useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { EmployeePicker } from "@/components/employee-picker"
import { FormDialog } from "@/components/form/form-kit"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  createLeaveRequest,
  previewLeaveRequest,
  updateLeaveRequest,
  type LeavePreview,
  type LeaveRequest,
  type LeaveType,
} from "@/services/leave"
import { previewMyLeave, requestMyLeave } from "@/services/me"
import { days } from "./utils"

type Errors = Partial<Record<"employee" | "type" | "start" | "end", string>>

/**
 * Records leave for an employee, or changes a pending request. Shows the
 * days it counts and what it leaves of the balance as the dates change.
 */
export function LeaveRequestDialog({
  types,
  employee,
  request,
  mine = false,
  onClose,
  onSaved,
}: {
  types: Pick<LeaveType, "uniqueId" | "name" | "isActive">[]
  /** Fixed employee (from their profile); otherwise the dialog asks */
  employee?: { uniqueId: string; fullName: string }
  /** The pending request being changed */
  request?: LeaveRequest
  /** The signed-in employee applying for themselves (self-service) */
  mine?: boolean
  onClose: () => void
  onSaved: (uniqueId: string) => void
}) {
  const { t } = useTranslation()
  const [employeeId, setEmployeeId] = useState(
    request?.employee.uniqueId ?? employee?.uniqueId ?? ""
  )
  const [typeId, setTypeId] = useState(request?.leaveType.uniqueId ?? "")
  const [start, setStart] = useState(request?.startDate ?? "")
  const [end, setEnd] = useState(request?.endDate ?? "")
  const [startHalf, setStartHalf] = useState(request?.startHalf ?? false)
  const [endHalf, setEndHalf] = useState(request?.endHalf ?? false)
  const [reason, setReason] = useState(request?.reason ?? "")
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<{
    key: string
    value: LeavePreview | null
    error: string | null
  } | null>(null)

  const sameDay = Boolean(start) && start === end
  const input = useMemo(
    () => ({
      employeeUniqueId: employeeId,
      leaveTypeUniqueId: typeId,
      startDate: start,
      endDate: end,
      startHalf,
      endHalf: sameDay ? false : endHalf,
      reason: reason.trim() || null,
    }),
    [employeeId, typeId, start, end, startHalf, endHalf, sameDay, reason]
  )
  // Browsers allow six-digit years while a date is being typed.
  const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v)
  const ready = Boolean(
    employeeId && typeId && isDate(start) && isDate(end) && end >= start
  )
  const previewKey = JSON.stringify({ ...input, reason: null })

  useEffect(() => {
    if (!ready) return
    let live = true
    const timer = setTimeout(() => {
      ;(mine
        ? previewMyLeave(withoutEmployee(input))
        : previewLeaveRequest(input, request?.uniqueId)
      )
        .then(
          (value) => live && setPreview({ key: previewKey, value, error: null })
        )
        .catch(
          (err) =>
            live &&
            setPreview({
              key: previewKey,
              value: null,
              error: err instanceof Error ? err.message : t("general_error"),
            })
        )
    }, 300)
    return () => {
      live = false
      clearTimeout(timer)
    }
    // The reason does not change the count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey, ready])

  const current = ready && preview?.key === previewKey ? preview : null

  const typeOptions = types
    .filter((x) => x.isActive)
    .map((x) => ({ value: x.uniqueId, label: x.name }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const next: Errors = {}
    if (!employeeId) next.employee = t("leave.form.required")
    if (!typeId) next.type = t("leave.form.required")
    if (!isDate(start)) next.start = t("leave.form.required")
    if (!isDate(end)) next.end = t("leave.form.required")
    else if (start && end < start) next.end = t("leave.form.end_before_start")
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      if (request) {
        toast.success(
          await updateLeaveRequest(request.uniqueId, {
            leaveTypeUniqueId: input.leaveTypeUniqueId,
            startDate: input.startDate,
            endDate: input.endDate,
            startHalf: input.startHalf,
            endHalf: input.endHalf,
            reason: input.reason,
          })
        )
        onSaved(request.uniqueId)
      } else {
        const saved = mine
          ? await requestMyLeave(withoutEmployee(input))
          : await createLeaveRequest(input)
        toast.success(saved.message)
        onSaved(saved.data.uniqueId)
      }
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormDialog
      title={
        request
          ? t("leave.form.edit_title")
          : mine
            ? t("me.leave.apply")
            : t("leave.form.new_title")
      }
      description={
        request?.employee.fullName ?? employee?.fullName ?? t("leave.form.text")
      }
      onClose={onClose}
      onSubmit={submit}
      isSubmitting={busy}
      submitLabel={request ? t("actions.save") : t("leave.form.submit")}
      wide
    >
      {!employee && !request && (
        <Field data-invalid={Boolean(errors.employee) || undefined}>
          <FieldLabel htmlFor="leave-employee">
            {t("leave.fields.employee")}
          </FieldLabel>
          <EmployeePicker
            value={employeeId}
            onChange={setEmployeeId}
            invalid={Boolean(errors.employee)}
          />
          <FieldError>{errors.employee}</FieldError>
        </Field>
      )}
      <Field data-invalid={Boolean(errors.type) || undefined}>
        <FieldLabel htmlFor="leave-type">{t("leave.fields.type")}</FieldLabel>
        <ComboboxSelect
          id="leave-type"
          className="w-full"
          options={typeOptions}
          value={typeId}
          onValueChange={setTypeId}
          placeholder={t("leave.form.type_placeholder")}
          aria-invalid={Boolean(errors.type)}
        />
        <FieldError>{errors.type}</FieldError>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={Boolean(errors.start) || undefined}>
          <FieldLabel htmlFor="leave-start">
            {t("leave.fields.startDate")}
          </FieldLabel>
          <Input
            id="leave-start"
            type="date"
            value={start}
            aria-invalid={Boolean(errors.start)}
            onChange={(e) => {
              setStart(e.target.value)
              if (!end || end < e.target.value) setEnd(e.target.value)
            }}
          />
          <FieldError>{errors.start}</FieldError>
        </Field>
        <Field data-invalid={Boolean(errors.end) || undefined}>
          <FieldLabel htmlFor="leave-end">
            {t("leave.fields.endDate")}
          </FieldLabel>
          <Input
            id="leave-end"
            type="date"
            value={end}
            min={start || undefined}
            aria-invalid={Boolean(errors.end)}
            onChange={(e) => setEnd(e.target.value)}
          />
          <FieldError>{errors.end}</FieldError>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field orientation="horizontal">
          <Switch
            id="leave-start-half"
            checked={startHalf}
            onCheckedChange={setStartHalf}
          />
          <FieldContent>
            <FieldLabel htmlFor="leave-start-half">
              {sameDay ? t("leave.form.half_day") : t("leave.form.start_half")}
            </FieldLabel>
          </FieldContent>
        </Field>
        {!sameDay && (
          <Field orientation="horizontal">
            <Switch
              id="leave-end-half"
              checked={endHalf}
              onCheckedChange={setEndHalf}
            />
            <FieldContent>
              <FieldLabel htmlFor="leave-end-half">
                {t("leave.form.end_half")}
              </FieldLabel>
            </FieldContent>
          </Field>
        )}
      </div>
      <Field>
        <FieldLabel htmlFor="leave-reason">
          {t("leave.fields.reason")}
        </FieldLabel>
        <Textarea
          id="leave-reason"
          rows={2}
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>

      {current?.error && (
        <Alert variant="destructive">
          <AlertDescription>{current.error}</AlertDescription>
        </Alert>
      )}
      {current?.value && <PreviewSummary preview={current.value} />}
      {!ready && (
        <FieldDescription>{t("leave.form.preview_hint")}</FieldDescription>
      )}
    </FormDialog>
  )
}

function withoutEmployee<T extends { employeeUniqueId: string }>(
  input: T
): Omit<T, "employeeUniqueId"> {
  const rest: Partial<T> = { ...input }
  delete rest.employeeUniqueId
  return rest as Omit<T, "employeeUniqueId">
}

function PreviewSummary({ preview }: { preview: LeavePreview }) {
  const { t } = useTranslation()
  const lines = [
    t(`leave.form.counts.${preview.dayBasis}`, { days: days(preview.days) }),
    preview.tracked
      ? t("leave.form.leaves", {
          available: days(preview.available),
          after: days(preview.after),
        })
      : null,
    Number(preview.payPercent) < 100
      ? t("leave.form.pay", { percent: days(preview.payPercent) })
      : null,
    preview.documentRequired ? t("leave.form.document_needed") : null,
  ].filter(Boolean)
  return (
    <Alert
      className={
        preview.overLimit
          ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
          : undefined
      }
    >
      <AlertDescription className="space-y-1">
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
        {preview.overLimit && (
          <p className="font-medium">{t("leave.form.over_limit")}</p>
        )}
        {!preview.legalConfirmed && (
          <p className="text-xs opacity-80">{t("leave.form.unconfirmed")}</p>
        )}
      </AlertDescription>
    </Alert>
  )
}
