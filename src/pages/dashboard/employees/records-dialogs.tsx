import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { z } from "zod"

import { FileUpload, type UploadHandlerOptions } from "@/components/file-upload"
import { ComboboxField } from "@/components/form/combobox-field"
import { FormDialog, TextareaField } from "@/components/form/form-kit"
import { DATE_PATTERN, NONE, fromNone } from "@/components/form/refs"
import { TextField } from "@/components/form/text-field"
import { Field, FieldLabel } from "@/components/ui/field"
import { countryOptions } from "@/lib/countries"
import { showSaveError } from "@/lib/form-errors"
import { formatFileSize, todayIso } from "@/lib/format"
import { WORK_STATUSES } from "@/services/employees"
import {
  QUALIFICATION_LEVELS,
  createLicence,
  createQualification,
  recordWorkStatus,
  updateEmployeeDocument,
  updateLicence,
  updateQualification,
  updateWorkStatus,
  uploadEmployeeDocument,
  type DocumentType,
  type EmployeeDocument,
  type Licence,
  type Qualification,
  type WorkStatusPeriod,
} from "@/services/records"
import { useValueOptions } from "./utils"

type Saved = () => void | Promise<void>

/** Mirrors backend/src/storage: 10 MB, and these types. */
const MAX_FILE_SIZE = 10 * 1024 * 1024
const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx"

function useSchemaParts() {
  const { t } = useTranslation()
  return useMemo(() => {
    const text = (max: number) =>
      z.string().trim().max(max, t("systemSettings.errors.too_long", { max }))
    return {
      text,
      required: (max: number) => text(max).min(1, t("validation.required")),
      optionalDate: z
        .string()
        .refine(
          (v) => !v || DATE_PATTERN.test(v),
          t("organisation.errors.date")
        ),
      date: z.string().regex(DATE_PATTERN, t("organisation.errors.date")),
    }
  }, [t])
}

function typeOptions(types: DocumentType[]) {
  return types.map((type) => ({ value: type.uniqueId, label: type.name }))
}

function documentOptions(documents: EmployeeDocument[], noneLabel: string) {
  return [
    { value: NONE, label: noneLabel },
    ...documents.map((doc) => ({
      value: doc.uniqueId,
      label: `${doc.title} (${doc.documentType.name})`,
    })),
  ]
}

// Documents

const DOCUMENT_FIELDS = [
  "documentTypeUniqueId",
  "title",
  "issuedOn",
  "expiresOn",
  "note",
] as const

/** Upload a new document, or edit the details of one already uploaded. */
export function DocumentDialog({
  employeeUniqueId,
  document,
  types,
  onClose,
  onSaved,
}: {
  employeeUniqueId: string
  /** Set when editing; the file itself cannot be replaced */
  document?: EmployeeDocument
  types: DocumentType[]
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const p = useSchemaParts()
  const schema = useMemo(
    () =>
      z.object({
        documentTypeUniqueId: z.string().min(1, t("validation.required")),
        title: p.required(200),
        issuedOn: p.optionalDate,
        expiresOn: p.optionalDate,
        note: p.text(1000),
      }),
    [p, t]
  )
  type Values = z.infer<typeof schema>
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      documentTypeUniqueId: document?.documentType.uniqueId ?? "",
      title: document?.title ?? "",
      issuedOn: document?.issuedOn ?? "",
      expiresOn: document?.expiresOn ?? "",
      note: document?.note ?? "",
    },
  })
  const typeId = useWatch({
    control: form.control,
    name: "documentTypeUniqueId",
  })
  const type = types.find((ty) => ty.uniqueId === typeId)

  /** Editing: saves the details. A new document saves by uploading. */
  async function submit(values: Values) {
    if (!document) return
    try {
      toast.success(
        await updateEmployeeDocument({
          uniqueId: document.uniqueId,
          documentTypeUniqueId: values.documentTypeUniqueId,
          title: values.title,
          issuedOn: values.issuedOn || null,
          expiresOn: values.expiresOn || null,
          note: values.note || null,
        })
      )
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, DOCUMENT_FIELDS)
    }
  }

  /** Checks the details, then sends them with the file, showing progress. */
  async function upload(file: File, options: UploadHandlerOptions) {
    if (!form.getValues("title").trim()) {
      form.setValue("title", file.name.replace(/\.[^.]+$/, ""))
    }
    if (!(await form.trigger())) {
      throw new Error(t("employees.documents.fix_fields"))
    }
    const values = form.getValues()
    const result = await uploadEmployeeDocument(
      employeeUniqueId,
      {
        file,
        documentTypeUniqueId: values.documentTypeUniqueId,
        title: values.title.trim(),
        issuedOn: values.issuedOn || null,
        expiresOn: values.expiresOn || null,
        note: values.note.trim() || null,
      },
      options
    )
    toast.success(result.message)
    onClose()
    await onSaved()
  }

  const { control } = form
  return (
    <FormDialog
      title={
        document
          ? t("employees.documents.edit")
          : t("employees.documents.upload")
      }
      description={
        document
          ? `${document.filename} · ${formatFileSize(document.size)}`
          : undefined
      }
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
      hideSubmit={!document}
    >
      <ComboboxField
        control={control}
        name="documentTypeUniqueId"
        label={t("employees.fields.documentType")}
        options={typeOptions(types)}
      />
      {type?.isConfidential && (
        <p className="text-sm text-muted-foreground">
          {t("employees.documents.confidential_text")}
        </p>
      )}
      <TextField
        control={control}
        name="title"
        label={t("employees.fields.title")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="issuedOn"
          label={t("employees.fields.issuedOn")}
          type="date"
        />
        {(type?.hasExpiry || document?.expiresOn) && (
          <TextField
            control={control}
            name="expiresOn"
            label={t("employees.fields.expiresOn")}
            type="date"
          />
        )}
      </div>
      <TextareaField
        control={control}
        name="note"
        label={t("employees.fields.note")}
      />
      {!document && (
        <Field>
          <FieldLabel>{t("employees.documents.file")}</FieldLabel>
          <FileUpload
            onUpload={upload}
            accept={ACCEPT}
            maxSize={MAX_FILE_SIZE}
            disabled={!typeId}
            description={
              typeId
                ? t("employees.documents.file_text")
                : t("employees.documents.type_first")
            }
          />
        </Field>
      )}
    </FormDialog>
  )
}

// Qualifications

const QUALIFICATION_FIELDS = [
  "level",
  "title",
  "fieldOfStudy",
  "institution",
  "country",
  "awardYear",
  "grade",
  "documentUniqueId",
] as const

export function QualificationDialog({
  employeeUniqueId,
  qualification,
  documents,
  onClose,
  onSaved,
}: {
  employeeUniqueId: string
  qualification?: Qualification
  documents: EmployeeDocument[]
  onClose: () => void
  onSaved: Saved
}) {
  const { t, i18n } = useTranslation()
  const valueOptions = useValueOptions()
  const p = useSchemaParts()
  const thisYear = new Date().getFullYear()
  const schema = useMemo(
    () =>
      z.object({
        level: z.enum(QUALIFICATION_LEVELS),
        title: p.required(200),
        fieldOfStudy: p.text(200),
        institution: p.required(200),
        country: z.string().length(2, t("validation.required")),
        awardYear: z
          .string()
          .trim()
          .refine(
            (v) =>
              !v ||
              (/^\d{4}$/.test(v) && Number(v) >= 1950 && Number(v) <= thisYear),
            t("systemSettings.errors.between", { min: 1950, max: thisYear })
          ),
        grade: p.text(50),
        documentUniqueId: z.string(),
      }),
    [p, t, thisYear]
  )
  type Values = z.infer<typeof schema>
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      level: qualification?.level ?? "BACHELOR",
      title: qualification?.title ?? "",
      fieldOfStudy: qualification?.fieldOfStudy ?? "",
      institution: qualification?.institution ?? "",
      country: qualification?.country ?? "TZ",
      awardYear: qualification?.awardYear?.toString() ?? "",
      grade: qualification?.grade ?? "",
      documentUniqueId: qualification?.document?.uniqueId ?? NONE,
    },
  })
  const countries = useMemo(
    () => countryOptions(i18n.language),
    [i18n.language]
  )

  async function submit(values: Values) {
    const input = {
      level: values.level,
      title: values.title,
      fieldOfStudy: values.fieldOfStudy || null,
      institution: values.institution,
      country: values.country,
      awardYear: values.awardYear ? Number(values.awardYear) : null,
      grade: values.grade || null,
      documentUniqueId: fromNone(values.documentUniqueId),
    }
    try {
      toast.success(
        qualification
          ? await updateQualification({
              uniqueId: qualification.uniqueId,
              ...input,
            })
          : await createQualification(employeeUniqueId, input)
      )
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, QUALIFICATION_FIELDS)
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={
        qualification
          ? t("employees.qualifications.edit")
          : t("employees.qualifications.add")
      }
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
      wide
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <ComboboxField
          control={control}
          name="level"
          label={t("employees.fields.level")}
          options={valueOptions(QUALIFICATION_LEVELS)}
        />
        <TextField
          control={control}
          name="title"
          label={t("employees.fields.qualificationTitle")}
          placeholder={t("employees.qualifications.title_placeholder")}
        />
        <TextField
          control={control}
          name="fieldOfStudy"
          label={t("employees.fields.fieldOfStudy")}
        />
        <TextField
          control={control}
          name="institution"
          label={t("employees.fields.institution")}
        />
        <ComboboxField
          control={control}
          name="country"
          label={t("employees.fields.country")}
          options={countries}
        />
        <div className="grid grid-cols-2 gap-4">
          <TextField
            control={control}
            name="awardYear"
            label={t("employees.fields.awardYear")}
            inputMode="numeric"
          />
          <TextField
            control={control}
            name="grade"
            label={t("employees.fields.grade")}
          />
        </div>
      </div>
      <ComboboxField
        control={control}
        name="documentUniqueId"
        label={t("employees.fields.certificate")}
        options={documentOptions(
          documents,
          t("employees.documents.none_linked")
        )}
      />
    </FormDialog>
  )
}

// Licences

const LICENCE_FIELDS = [
  "name",
  "issuingBody",
  "licenceNumber",
  "issuedOn",
  "expiresOn",
  "documentUniqueId",
] as const

export function LicenceDialog({
  employeeUniqueId,
  licence,
  documents,
  onClose,
  onSaved,
}: {
  employeeUniqueId: string
  licence?: Licence
  documents: EmployeeDocument[]
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const p = useSchemaParts()
  const schema = useMemo(
    () =>
      z.object({
        name: p.required(200),
        issuingBody: p.required(200),
        licenceNumber: p.text(100),
        issuedOn: p.optionalDate,
        expiresOn: p.optionalDate,
        documentUniqueId: z.string(),
      }),
    [p]
  )
  type Values = z.infer<typeof schema>
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: licence?.name ?? "",
      issuingBody: licence?.issuingBody ?? "",
      licenceNumber: licence?.licenceNumber ?? "",
      issuedOn: licence?.issuedOn ?? "",
      expiresOn: licence?.expiresOn ?? "",
      documentUniqueId: licence?.document?.uniqueId ?? NONE,
    },
  })

  async function submit(values: Values) {
    const input = {
      name: values.name,
      issuingBody: values.issuingBody,
      licenceNumber: values.licenceNumber || null,
      issuedOn: values.issuedOn || null,
      expiresOn: values.expiresOn || null,
      documentUniqueId: fromNone(values.documentUniqueId),
    }
    try {
      toast.success(
        licence
          ? await updateLicence({ uniqueId: licence.uniqueId, ...input })
          : await createLicence(employeeUniqueId, input)
      )
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, LICENCE_FIELDS)
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={
        licence ? t("employees.licences.edit") : t("employees.licences.add")
      }
      description={t("employees.licences.dialog_text")}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
    >
      <TextField
        control={control}
        name="name"
        label={t("employees.fields.licenceName")}
        placeholder={t("employees.licences.name_placeholder")}
      />
      <TextField
        control={control}
        name="issuingBody"
        label={t("employees.fields.issuingBody")}
      />
      <TextField
        control={control}
        name="licenceNumber"
        label={t("employees.fields.licenceNumber")}
        autoComplete="off"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="issuedOn"
          label={t("employees.fields.issuedOn")}
          type="date"
        />
        <TextField
          control={control}
          name="expiresOn"
          label={t("employees.fields.expiresOn")}
          type="date"
        />
      </div>
      <ComboboxField
        control={control}
        name="documentUniqueId"
        label={t("employees.fields.licenceCopy")}
        options={documentOptions(
          documents,
          t("employees.documents.none_linked")
        )}
      />
    </FormDialog>
  )
}

// Work status

const WORK_STATUS_FIELDS = ["status", "startDate", "endDate", "note"] as const

export function WorkStatusDialog({
  employeeUniqueId,
  period,
  onClose,
  onSaved,
}: {
  employeeUniqueId: string
  period?: WorkStatusPeriod
  onClose: () => void
  onSaved: Saved
}) {
  const { t } = useTranslation()
  const valueOptions = useValueOptions()
  const p = useSchemaParts()
  const schema = useMemo(
    () =>
      z.object({
        status: z.enum(WORK_STATUSES),
        startDate: p.date,
        endDate: p.optionalDate,
        note: p.text(1000),
      }),
    [p]
  )
  type Values = z.infer<typeof schema>
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      status: (period?.status as Values["status"]) ?? "ON_LEAVE",
      startDate: period?.startDate ?? todayIso(),
      endDate: period?.endDate ?? "",
      note: period?.note ?? "",
    },
  })

  async function submit(values: Values) {
    const input = {
      status: values.status,
      startDate: values.startDate,
      endDate: values.endDate || null,
      note: values.note || null,
    }
    try {
      toast.success(
        period
          ? await updateWorkStatus({ uniqueId: period.uniqueId, ...input })
          : await recordWorkStatus(employeeUniqueId, input)
      )
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, WORK_STATUS_FIELDS)
    }
  }

  const { control } = form
  return (
    <FormDialog
      title={
        period
          ? t("employees.work_status.edit")
          : t("employees.work_status.add")
      }
      description={t("employees.work_status.dialog_text")}
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
    >
      <ComboboxField
        control={control}
        name="status"
        label={t("employees.fields.workStatus")}
        options={valueOptions(WORK_STATUSES)}
        searchable={false}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="startDate"
          label={t("employees.fields.startDate")}
          type="date"
        />
        <TextField
          control={control}
          name="endDate"
          label={t("employees.fields.endDate")}
          type="date"
        />
      </div>
      <TextareaField
        control={control}
        name="note"
        label={t("employees.fields.note")}
      />
    </FormDialog>
  )
}
