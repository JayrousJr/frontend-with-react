import { useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { FormDialog } from "@/components/form/form-kit"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { todayIso } from "@/lib/format"
import {
  EXIT_STEPS_NEEDING_NOTE,
  addClearanceItem,
  issueExitCertificate,
  recordExitInterview,
  runExitStep,
  setClearanceItem,
  type ClearanceItem,
  type Exit,
  type ExitStep,
} from "@/services/exits"

type Done = () => void

/** Runs `action`, shows its message, and closes on success. */
function useRunner(onClose: () => void, onDone: Done) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  async function run(action: () => Promise<string>) {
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
  return { busy, run }
}

function NoteField({
  id,
  label,
  value,
  onChange,
  required,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        value={value}
        rows={3}
        maxLength={1000}
        required={required}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  )
}

/** A workflow step with a note; returning and cancelling need one. */
export function ExitStepDialog({
  exit,
  step,
  onClose,
  onDone,
}: {
  exit: Exit
  step: ExitStep
  onClose: () => void
  onDone: Done
}) {
  const { t } = useTranslation()
  const [note, setNote] = useState("")
  const { busy, run } = useRunner(onClose, onDone)
  const required = EXIT_STEPS_NEEDING_NOTE.includes(step)
  return (
    <FormDialog
      title={t(`exits.steps.${step}.title`)}
      description={t(`exits.steps.${step}.text`, {
        name: exit.employee.fullName,
      })}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        if (required && !note.trim()) {
          toast.error(t("exits.steps.note_required"))
          return
        }
        void run(() => runExitStep(step, exit.uniqueId, note.trim() || null))
      }}
      isSubmitting={busy}
      submitLabel={t(`exits.steps.${step}.action`)}
    >
      <NoteField
        id="exit-step-note"
        label={required ? t("exits.steps.reason") : t("exits.steps.note")}
        value={note}
        onChange={setNote}
        required={required}
      />
    </FormDialog>
  )
}

/** Waives a checklist item, with the reason. */
export function WaiveDialog({
  item,
  onClose,
  onDone,
}: {
  item: ClearanceItem
  onClose: () => void
  onDone: Done
}) {
  const { t } = useTranslation()
  const [note, setNote] = useState("")
  const { busy, run } = useRunner(onClose, onDone)
  return (
    <FormDialog
      title={t("exits.clearance.waive_title")}
      description={item.name}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        if (!note.trim()) {
          toast.error(t("exits.steps.note_required"))
          return
        }
        void run(() =>
          setClearanceItem({
            uniqueId: item.uniqueId,
            status: "WAIVED",
            note: note.trim(),
          })
        )
      }}
      isSubmitting={busy}
      submitLabel={t("exits.clearance.waive")}
    >
      <NoteField
        id="waive-note"
        label={t("exits.steps.reason")}
        value={note}
        onChange={setNote}
        required
      />
    </FormDialog>
  )
}

export function AddItemDialog({
  exit,
  onClose,
  onDone,
}: {
  exit: Exit
  onClose: () => void
  onDone: Done
}) {
  const { t } = useTranslation()
  const [name, setName] = useState("")
  const { busy, run } = useRunner(onClose, onDone)
  return (
    <FormDialog
      title={t("exits.clearance.add_title")}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) {
          void run(() => addClearanceItem(exit.uniqueId, name.trim()))
        }
      }}
      isSubmitting={busy}
      submitLabel={t("exits.clearance.add")}
    >
      <Field>
        <FieldLabel htmlFor="item-name">{t("exits.clearance.item")}</FieldLabel>
        <Input
          id="item-name"
          value={name}
          maxLength={200}
          required
          placeholder={t("exits.clearance.item_placeholder")}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

const REHIRE_OPTIONS = ["UNDECIDED", "YES", "NO"] as const

export function InterviewDialog({
  exit,
  onClose,
  onDone,
}: {
  exit: Exit
  onClose: () => void
  onDone: Done
}) {
  const { t } = useTranslation()
  const [date, setDate] = useState(exit.interviewDate ?? todayIso())
  const [by, setBy] = useState(exit.interviewedBy ?? "")
  const [notes, setNotes] = useState(exit.interviewNotes ?? "")
  const [rehire, setRehire] = useState<string>(
    exit.eligibleForRehire === null
      ? "UNDECIDED"
      : exit.eligibleForRehire
        ? "YES"
        : "NO"
  )
  const { busy, run } = useRunner(onClose, onDone)
  return (
    <FormDialog
      wide
      title={t("exits.interview.title")}
      description={t("exits.interview.text")}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        void run(() =>
          recordExitInterview({
            uniqueId: exit.uniqueId,
            interviewDate: date,
            interviewedBy: by.trim() || null,
            notes: notes.trim() || null,
            eligibleForRehire: rehire === "UNDECIDED" ? null : rehire === "YES",
          })
        )
      }}
      isSubmitting={busy}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field>
          <FieldLabel htmlFor="interview-date">
            {t("exits.interview.date")}
          </FieldLabel>
          <Input
            id="interview-date"
            type="date"
            value={date}
            required
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="interview-by">
            {t("exits.interview.by")}
          </FieldLabel>
          <Input
            id="interview-by"
            value={by}
            maxLength={200}
            onChange={(e) => setBy(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="interview-rehire">
            {t("exits.interview.rehire")}
          </FieldLabel>
          <ComboboxSelect
            id="interview-rehire"
            className="w-full"
            searchable={false}
            value={rehire}
            onValueChange={(value) => setRehire(value || "UNDECIDED")}
            options={REHIRE_OPTIONS.map((value) => ({
              value,
              label: t(`exits.interview.rehire_values.${value}`),
            }))}
          />
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="interview-notes">
          {t("exits.interview.notes")}
        </FieldLabel>
        <Textarea
          id="interview-notes"
          value={notes}
          rows={6}
          maxLength={10_000}
          placeholder={t("exits.interview.notes_placeholder")}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

export function CertificateDialog({
  exit,
  onClose,
  onDone,
}: {
  exit: Exit
  onClose: () => void
  onDone: Done
}) {
  const { t } = useTranslation()
  const [showReason, setShowReason] = useState(exit.certificateShowsReason)
  const { busy, run } = useRunner(onClose, onDone)
  return (
    <FormDialog
      title={
        exit.certificateIssuedOn
          ? t("exits.certificate.reissue")
          : t("exits.certificate.issue")
      }
      description={t("exits.certificate.text")}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        void run(() => issueExitCertificate(exit.uniqueId, showReason))
      }}
      isSubmitting={busy}
      submitLabel={t("exits.certificate.issue_action")}
    >
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor="show-reason">
            {t("exits.certificate.show_reason")}
          </FieldLabel>
          <FieldDescription>
            {t("exits.certificate.show_reason_text")}
          </FieldDescription>
        </FieldContent>
        <Switch
          id="show-reason"
          checked={showReason}
          onCheckedChange={setShowReason}
        />
      </Field>
    </FormDialog>
  )
}
