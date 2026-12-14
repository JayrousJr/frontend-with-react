import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { FileUpload, type UploadHandlerOptions } from "@/components/file-upload"
import { FormDialog } from "@/components/form/form-kit"
import { NONE, fromNone } from "@/components/form/refs"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { todayIso } from "@/lib/format"
import {
  STEPS_NEEDING_NOTE,
  amendContract,
  runContractStep,
  signContract,
  type ContractDetail,
  type ContractStep,
} from "@/services/contracts"
import {
  fetchDocumentTypes,
  fetchEmployeeRecords,
  uploadEmployeeDocument,
  type DocumentType,
  type EmployeeDocument,
} from "@/services/records"

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback
}

/** A workflow step with a note; returning and cancelling need one. */
export function StepDialog({
  contract,
  step,
  onClose,
  onDone,
}: {
  contract: ContractDetail
  step: ContractStep
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const required = STEPS_NEEDING_NOTE.includes(step)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (required && !note.trim()) {
      toast.error(t("contracts.steps.note_required"))
      return
    }
    setBusy(true)
    try {
      toast.success(
        await runContractStep(step, contract.uniqueId, note.trim() || null)
      )
      onClose()
      onDone()
    } catch (err) {
      toast.error(errorText(err, t("general_error")))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormDialog
      title={t(`contracts.steps.${step}.title`)}
      description={t(`contracts.steps.${step}.text`, {
        number: contract.contractNumber,
        name: contract.employee.fullName,
      })}
      onClose={onClose}
      onSubmit={submit}
      isSubmitting={busy}
      submitLabel={t(`contracts.steps.${step}.action`)}
    >
      <Field>
        <FieldLabel htmlFor="step-note">
          {required ? t("contracts.steps.reason") : t("contracts.steps.note")}
        </FieldLabel>
        <Textarea
          id="step-note"
          value={note}
          rows={3}
          maxLength={1000}
          required={required}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

/** Records the employee's signature and, optionally, the signed copy. */
export function SignDialog({
  contract,
  onClose,
  onDone,
}: {
  contract: ContractDetail
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [signedOn, setSignedOn] = useState(todayIso())
  const [documentId, setDocumentId] = useState<string>(NONE)
  const [note, setNote] = useState("")
  const [documents, setDocuments] = useState<EmployeeDocument[]>([])
  const [types, setTypes] = useState<DocumentType[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    fetchEmployeeRecords(contract.employee.uniqueId)
      .then((records) => {
        if (live) setDocuments(records.documents)
      })
      .catch(() => {
        // Without the list the signature can still be recorded.
      })
    fetchDocumentTypes()
      .then((all) => {
        if (live) setTypes(all)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [contract.employee.uniqueId])

  // The first version is filed as a contract, later ones as amendments.
  const copyType = types.find(
    (type) =>
      type.code === (contract.version > 1 ? "CONTRACT_AMENDMENT" : "CONTRACT")
  )

  /** Files the signed copy on the employee and picks it for this contract. */
  async function uploadCopy(file: File, options: UploadHandlerOptions) {
    if (!copyType) throw new Error(t("contracts.sign.no_type"))
    const title = t("contracts.sign.copy_title", {
      number: contract.contractNumber,
      version: contract.version,
    })
    const result = await uploadEmployeeDocument(
      contract.employee.uniqueId,
      { file, documentTypeUniqueId: copyType.uniqueId, title },
      options
    )
    setDocuments((prev) => [
      ...prev,
      {
        uniqueId: result.uniqueId,
        title,
        documentType: {
          uniqueId: copyType.uniqueId,
          code: copyType.code,
          name: copyType.name,
        },
      } as EmployeeDocument,
    ])
    setDocumentId(result.uniqueId)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      toast.success(
        await signContract({
          uniqueId: contract.uniqueId,
          signedOn,
          documentUniqueId: fromNone(documentId),
          note: note.trim() || null,
        })
      )
      onClose()
      onDone()
    } catch (err) {
      toast.error(errorText(err, t("general_error")))
    } finally {
      setBusy(false)
    }
  }

  const startsLater = contract.startDate > todayIso()
  return (
    <FormDialog
      title={t("contracts.sign.title")}
      description={
        startsLater
          ? t("contracts.sign.text_later")
          : t("contracts.sign.text_now")
      }
      onClose={onClose}
      onSubmit={submit}
      isSubmitting={busy}
      submitLabel={t("contracts.sign.action")}
    >
      <Field>
        <FieldLabel htmlFor="signed-on">
          {t("contracts.fields.signedOn")}
        </FieldLabel>
        <Input
          id="signed-on"
          type="date"
          value={signedOn}
          max={todayIso()}
          required
          onChange={(e) => setSignedOn(e.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="signed-copy">
          {t("contracts.fields.document")}
        </FieldLabel>
        <ComboboxSelect
          id="signed-copy"
          className="w-full"
          value={documentId}
          onValueChange={(value) => setDocumentId(value ?? NONE)}
          options={[
            { value: NONE, label: t("contracts.sign.no_document") },
            ...documents.map((d) => ({
              value: d.uniqueId,
              label: `${d.title} (${d.documentType.name})`,
            })),
          ]}
        />
        <FieldDescription>{t("contracts.sign.document_hint")}</FieldDescription>
      </Field>
      <FileUpload
        onUpload={uploadCopy}
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        maxSize={10 * 1024 * 1024}
        disabled={!copyType}
        label={t("contracts.sign.upload")}
        description={t("contracts.sign.upload_text")}
      />
      <Field>
        <FieldLabel htmlFor="sign-note">{t("contracts.steps.note")}</FieldLabel>
        <Textarea
          id="sign-note"
          value={note}
          rows={2}
          maxLength={1000}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

/** Starts a new draft version; the reason is kept with it. */
export function AmendDialog({
  contract,
  onClose,
  onDone,
}: {
  contract: ContractDetail
  onClose: () => void
  /** Called with the new draft's uniqueId */
  onDone: (uniqueId: string) => void
}) {
  const { t } = useTranslation()
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!reason.trim()) {
      toast.error(t("contracts.steps.note_required"))
      return
    }
    setBusy(true)
    try {
      const result = await amendContract(contract.uniqueId, reason.trim())
      toast.success(result.message)
      onClose()
      onDone(result.data.uniqueId)
    } catch (err) {
      toast.error(errorText(err, t("general_error")))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormDialog
      title={t("contracts.amend.title")}
      description={t("contracts.amend.text", {
        number: contract.contractNumber,
        version: contract.version + 1,
      })}
      onClose={onClose}
      onSubmit={submit}
      isSubmitting={busy}
      submitLabel={t("contracts.amend.action")}
    >
      <Field>
        <FieldLabel htmlFor="amend-reason">
          {t("contracts.amend.reason")}
        </FieldLabel>
        <Textarea
          id="amend-reason"
          value={reason}
          rows={3}
          maxLength={1000}
          required
          placeholder={t("contracts.amend.placeholder")}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}
