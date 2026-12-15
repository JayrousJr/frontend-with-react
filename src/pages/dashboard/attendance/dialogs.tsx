import { useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { EmployeePicker } from "@/components/employee-picker"
import { FormDialog } from "@/components/form/form-kit"
import { MonthPicker } from "@/components/form/month-picker"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { formatCalendarDate } from "@/lib/format"
import {
  OVERTIME_CATEGORIES,
  approveCorrection,
  approveOvertime,
  cancelCorrection,
  cancelOvertime,
  hours,
  recordAttendance,
  rejectCorrection,
  rejectOvertime,
  requestCorrection,
  requestOvertime,
  type AttendanceCorrection,
  type AttendanceDay,
  type OvertimeCategory,
  type OvertimeRequest,
} from "@/services/attendance"
import type { EmployeeRef } from "@/services/employees"
import { clockText } from "./utils"

function useSubmit(onClose: () => void, onDone: () => void) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  async function submit(action: () => Promise<string>) {
    setBusy(true)
    try {
      toast.success(await action())
      onClose()
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }
  return { busy, submit }
}

function Times({
  clockIn,
  clockOut,
  setIn,
  setOut,
  hint,
}: {
  clockIn: string
  clockOut: string
  setIn: (v: string) => void
  setOut: (v: string) => void
  hint?: string
}) {
  const { t } = useTranslation()
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor="att-in">
          {t("attendance.fields.clockIn")}
        </FieldLabel>
        <Input
          id="att-in"
          type="time"
          value={clockIn}
          onChange={(e) => setIn(e.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="att-out">
          {t("attendance.fields.clockOut")}
        </FieldLabel>
        <Input
          id="att-out"
          type="time"
          value={clockOut}
          onChange={(e) => setOut(e.target.value)}
        />
        <FieldDescription>
          {hint ?? t("attendance.form.next_day")}
        </FieldDescription>
      </Field>
    </div>
  )
}

/** Times typed in by HR for a day that has none. */
export function RecordDialog({
  employee,
  date: initialDate,
  onClose,
  onDone,
}: {
  employee?: EmployeeRef
  date?: string
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { busy, submit } = useSubmit(onClose, onDone)
  const [employeeId, setEmployeeId] = useState(employee?.uniqueId ?? "")
  const [date, setDate] = useState(initialDate ?? "")
  const [clockIn, setIn] = useState("")
  const [clockOut, setOut] = useState("")
  const [note, setNote] = useState("")
  return (
    <FormDialog
      title={t("attendance.form.record_title")}
      description={
        employee
          ? `${employee.fullName}${initialDate ? ` · ${formatCalendarDate(initialDate)}` : ""}`
          : t("attendance.form.record_text")
      }
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t("attendance.form.record_action")}
      onSubmit={(e) => {
        e.preventDefault()
        if (!employeeId || !date || (!clockIn && !clockOut) || !note.trim()) {
          toast.error(t("attendance.form.record_missing"))
          return
        }
        void submit(() =>
          recordAttendance({
            employeeUniqueId: employeeId,
            date,
            clockIn: clockIn || null,
            clockOut: clockOut || null,
            note: note.trim(),
          })
        )
      }}
    >
      {!employee && (
        <Field>
          <FieldLabel htmlFor="att-employee">
            {t("attendance.fields.employee")}
          </FieldLabel>
          <EmployeePicker
            id="att-employee"
            value={employeeId}
            onChange={setEmployeeId}
          />
        </Field>
      )}
      {!initialDate && (
        <Field>
          <FieldLabel htmlFor="att-date">
            {t("attendance.fields.date")}
          </FieldLabel>
          <Input
            id="att-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
      )}
      <Times
        clockIn={clockIn}
        clockOut={clockOut}
        setIn={setIn}
        setOut={setOut}
      />
      <Field>
        <FieldLabel htmlFor="att-note">
          {t("attendance.fields.why_manual")}
        </FieldLabel>
        <Textarea
          id="att-note"
          rows={3}
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

/** Asks to change a day's times; the old ones stay on the request. */
export function CorrectionDialog({
  employee,
  day,
  onClose,
  onDone,
}: {
  employee: EmployeeRef
  day: AttendanceDay
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { busy, submit } = useSubmit(onClose, onDone)
  const [clockIn, setIn] = useState(day.clockIn ?? "")
  const [clockOut, setOut] = useState(day.clockOut ?? "")
  const [reason, setReason] = useState("")
  const changed =
    clockIn !== (day.clockIn ?? "") || clockOut !== (day.clockOut ?? "")
  return (
    <FormDialog
      title={t("attendance.form.correct_title")}
      description={t("attendance.form.correct_text", {
        name: employee.fullName,
        date: formatCalendarDate(day.date),
        clockIn: clockText(day.clockIn),
        clockOut: clockText(day.clockOut, day.clockOutNextDay),
      })}
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t("attendance.form.correct_action")}
      onSubmit={(e) => {
        e.preventDefault()
        if (!changed || !reason.trim()) {
          toast.error(t("attendance.form.correct_missing"))
          return
        }
        void submit(() =>
          requestCorrection({
            employeeUniqueId: employee.uniqueId,
            date: day.date,
            clockIn: clockIn !== (day.clockIn ?? "") ? clockIn || null : null,
            clockOut:
              clockOut !== (day.clockOut ?? "") ? clockOut || null : null,
            reason: reason.trim(),
          })
        )
      }}
    >
      <Times
        clockIn={clockIn}
        clockOut={clockOut}
        setIn={setIn}
        setOut={setOut}
      />
      <Field>
        <FieldLabel htmlFor="att-reason">
          {t("attendance.fields.reason")}
        </FieldLabel>
        <Textarea
          id="att-reason"
          rows={3}
          maxLength={2000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <FieldDescription>{t("attendance.form.correct_hint")}</FieldDescription>
      </Field>
    </FormDialog>
  )
}

const AUTO = "__auto"

/** Asks for overtime, before or after the work. */
export function OvertimeDialog({
  employee,
  day,
  onClose,
  onDone,
}: {
  employee?: EmployeeRef
  day?: AttendanceDay
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { busy, submit } = useSubmit(onClose, onDone)
  const [employeeId, setEmployeeId] = useState(employee?.uniqueId ?? "")
  const [date, setDate] = useState(day?.date ?? "")
  const suggested = day && day.extraMinutes > 0 ? day.extraMinutes : 0
  const [amount, setAmount] = useState(
    suggested ? String(Math.round((suggested / 60) * 100) / 100) : ""
  )
  const [category, setCategory] = useState<string>(AUTO)
  const [period, setPeriod] = useState("")
  const [reason, setReason] = useState("")
  return (
    <FormDialog
      title={t("attendance.form.overtime_title")}
      description={
        day && employee
          ? t("attendance.form.overtime_text", {
              name: employee.fullName,
              date: formatCalendarDate(day.date),
              extra: hours(day.extraMinutes),
            })
          : t("attendance.form.overtime_general")
      }
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t("attendance.form.overtime_action")}
      onSubmit={(e) => {
        e.preventDefault()
        const minutes = Math.round(Number(amount) * 60)
        if (!employeeId || !date || !(minutes > 0) || !reason.trim()) {
          toast.error(t("attendance.form.overtime_missing"))
          return
        }
        void submit(() =>
          requestOvertime({
            employeeUniqueId: employeeId,
            date,
            minutes,
            category: category === AUTO ? null : (category as OvertimeCategory),
            reason: reason.trim(),
            payPeriod: period || null,
          })
        )
      }}
    >
      {!employee && (
        <Field>
          <FieldLabel htmlFor="ot-employee">
            {t("attendance.fields.employee")}
          </FieldLabel>
          <EmployeePicker
            id="ot-employee"
            value={employeeId}
            onChange={setEmployeeId}
          />
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {!day && (
          <Field>
            <FieldLabel htmlFor="ot-date">
              {t("attendance.fields.date")}
            </FieldLabel>
            <Input
              id="ot-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="ot-hours">
            {t("attendance.fields.hours")}
          </FieldLabel>
          <Input
            id="ot-hours"
            type="number"
            min={0.25}
            max={16}
            step={0.25}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="ot-category">
            {t("attendance.fields.category")}
          </FieldLabel>
          <ComboboxSelect
            id="ot-category"
            className="w-full"
            searchable={false}
            options={[
              { value: AUTO, label: t("attendance.form.category_auto") },
              ...OVERTIME_CATEGORIES.map((c) => ({
                value: c,
                label: t(`attendance.categories.${c}`),
              })),
            ]}
            value={category}
            onValueChange={setCategory}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="ot-period">
            {t("attendance.fields.pay_period")}
          </FieldLabel>
          <MonthPicker id="ot-period" value={period} onChange={setPeriod} />
          <FieldDescription>
            {t("attendance.form.period_hint")}
          </FieldDescription>
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="ot-reason">
          {t("attendance.fields.reason")}
        </FieldLabel>
        <Textarea
          id="ot-reason"
          rows={3}
          maxLength={2000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

export type Step = "approve" | "reject" | "cancel"

/** Approve, reject or withdraw a correction. */
export function CorrectionStepDialog({
  correction,
  step,
  onClose,
  onDone,
}: {
  correction: AttendanceCorrection
  step: Step
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { busy, submit } = useSubmit(onClose, onDone)
  const [note, setNote] = useState("")
  const required = step === "reject"
  return (
    <FormDialog
      title={t(`attendance.correction_steps.${step}.title`)}
      description={t(`attendance.correction_steps.${step}.text`, {
        name: correction.employee.fullName,
        date: formatCalendarDate(correction.workDate),
      })}
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t(`attendance.correction_steps.${step}.action`)}
      onSubmit={(e) => {
        e.preventDefault()
        if (required && !note.trim()) {
          toast.error(t("attendance.note_required"))
          return
        }
        void submit(() =>
          step === "approve"
            ? approveCorrection(correction.uniqueId, note.trim())
            : step === "reject"
              ? rejectCorrection(correction.uniqueId, note.trim())
              : cancelCorrection(correction.uniqueId)
        )
      }}
    >
      {step !== "cancel" && (
        <Field>
          <FieldLabel htmlFor="corr-note">
            {required
              ? t("attendance.fields.reason")
              : t("attendance.fields.note")}
          </FieldLabel>
          <Textarea
            id="corr-note"
            rows={3}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      )}
    </FormDialog>
  )
}

/** Approve (perhaps fewer minutes, another pay month), reject or cancel overtime. */
export function OvertimeStepDialog({
  overtime,
  step,
  onClose,
  onDone,
}: {
  overtime: OvertimeRequest
  step: Step
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { busy, submit } = useSubmit(onClose, onDone)
  const [note, setNote] = useState("")
  const [amount, setAmount] = useState(
    String(Math.round((overtime.requestedMinutes / 60) * 100) / 100)
  )
  const [period, setPeriod] = useState("")
  const minutes = Math.round(Number(amount) * 60)
  const over =
    step === "approve" &&
    overtime.cycleMinutes + minutes > overtime.cycleLimitMinutes
  const required = step === "reject" || over
  return (
    <FormDialog
      title={t(`attendance.overtime_steps.${step}.title`)}
      description={t(`attendance.overtime_steps.${step}.text`, {
        name: overtime.employee.fullName,
        date: formatCalendarDate(overtime.workDate),
        hours: hours(overtime.requestedMinutes),
      })}
      onClose={onClose}
      isSubmitting={busy}
      submitLabel={t(`attendance.overtime_steps.${step}.action`)}
      onSubmit={(e) => {
        e.preventDefault()
        if (required && !note.trim()) {
          toast.error(t("attendance.note_required"))
          return
        }
        void submit(() =>
          step === "approve"
            ? approveOvertime(overtime.uniqueId, {
                approvedMinutes: minutes,
                payPeriod: period || undefined,
                note: note.trim() || undefined,
              })
            : step === "reject"
              ? rejectOvertime(overtime.uniqueId, note.trim())
              : cancelOvertime(overtime.uniqueId, note.trim() || undefined)
        )
      }}
    >
      {step === "approve" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="ot-approved">
                {t("attendance.fields.approved_hours")}
              </FieldLabel>
              <Input
                id="ot-approved"
                type="number"
                min={0}
                max={overtime.requestedMinutes / 60}
                step={0.25}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <FieldDescription>
                {overtime.extraMinutes != null
                  ? t("attendance.form.extra_on_record", {
                      hours: hours(overtime.extraMinutes),
                    })
                  : t("attendance.form.no_record")}
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="ot-move">
                {t("attendance.fields.pay_period")}
              </FieldLabel>
              <MonthPicker
                id="ot-move"
                value={period || overtime.payPeriod}
                onChange={setPeriod}
              />
            </Field>
          </div>
          <p
            className={
              over
                ? "text-sm text-destructive"
                : "text-sm text-muted-foreground"
            }
          >
            {t("attendance.form.cycle", {
              used: hours(overtime.cycleMinutes),
              limit: hours(overtime.cycleLimitMinutes),
            })}
            {over && ` ${t("attendance.form.cycle_over")}`}
          </p>
        </>
      )}
      <Field>
        <FieldLabel htmlFor="ot-note">
          {required
            ? t("attendance.fields.reason")
            : t("attendance.fields.note")}
        </FieldLabel>
        <Textarea
          id="ot-note"
          rows={3}
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}
