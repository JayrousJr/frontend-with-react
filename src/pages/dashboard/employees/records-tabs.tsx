import { useTranslation } from "react-i18next"
import {
  BadgeCheckIcon,
  DownloadIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { countryName } from "@/lib/countries"
import { formatCalendarDate, formatFileSize } from "@/lib/format"
import {
  deleteEmployeeDocument,
  deleteLicence,
  deleteQualification,
  deleteWorkStatus,
  openEmployeeDocument,
  setQualificationVerified,
  type EmployeeDocument,
  type ExpiryStatus,
  type Licence,
  type Qualification,
  type WorkStatusPeriod,
} from "@/services/records"

/** What the record tables ask the page to do. */
export type RecordActions = {
  canManage: boolean
  editDocument: (document?: EmployeeDocument) => void
  editQualification: (qualification?: Qualification) => void
  editLicence: (licence?: Licence) => void
  editWorkStatus: (period?: WorkStatusPeriod) => void
  confirmDelete: (
    title: string,
    description: string,
    run: () => Promise<string>
  ) => void
  /** Runs a change that needs no form and refreshes */
  run: (change: () => Promise<string>) => void
}

function Panel({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>
  )
}

export function ExpiryCell({
  date,
  status,
}: {
  date: string | null
  status: ExpiryStatus
}) {
  const { t } = useTranslation()
  if (!date) return <>—</>
  return (
    <span className="inline-flex items-center gap-2 tabular-nums">
      {formatCalendarDate(date)}
      {status === "EXPIRED" && (
        <Badge variant="destructive">{t("employees.expiry.EXPIRED")}</Badge>
      )}
      {status === "EXPIRING" && (
        <Badge variant="secondary">{t("employees.expiry.EXPIRING")}</Badge>
      )}
    </span>
  )
}

function EditDelete({
  editLabel,
  onEdit,
  onDelete,
}: {
  editLabel: string
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={editLabel}
        onClick={onEdit}
      >
        <PencilIcon className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="text-destructive"
        aria-label={t("rbac.delete")}
        onClick={onDelete}
      >
        <Trash2Icon className="size-4" />
      </Button>
    </>
  )
}

export function DocumentsPanel({
  documents,
  actions,
}: {
  documents: EmployeeDocument[]
  actions: RecordActions
}) {
  const { t } = useTranslation()
  async function open(doc: EmployeeDocument) {
    try {
      await openEmployeeDocument(doc)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }
  return (
    <Panel
      title={t("employees.tabs.documents")}
      description={t("employees.documents.text")}
      action={
        actions.canManage && (
          <Button onClick={() => actions.editDocument()}>
            <UploadIcon />
            {t("employees.documents.upload")}
          </Button>
        )
      }
    >
      {documents.length === 0 ? (
        <Empty>{t("employees.documents.none")}</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("employees.fields.title")}</TableHead>
              <TableHead>{t("employees.fields.documentType")}</TableHead>
              <TableHead>{t("employees.fields.issuedOn")}</TableHead>
              <TableHead>{t("employees.fields.expiresOn")}</TableHead>
              <TableHead>{t("employees.documents.file")}</TableHead>
              <TableHead>{t("employees.documents.uploaded")}</TableHead>
              <TableHead className="text-right">{t("rbac.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((doc) => (
              <TableRow key={doc.uniqueId}>
                <TableCell>
                  <div className="font-medium">{doc.title}</div>
                  {doc.note && (
                    <div className="max-w-64 truncate text-xs text-muted-foreground">
                      {doc.note}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-2">
                    {doc.documentType.name}
                    {doc.isConfidential && (
                      <Badge variant="outline">
                        {t("organisation.fields.confidential")}
                      </Badge>
                    )}
                  </span>
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatCalendarDate(doc.issuedOn)}
                </TableCell>
                <TableCell>
                  <ExpiryCell date={doc.expiresOn} status={doc.expiryStatus} />
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <div className="max-w-48 truncate">{doc.filename}</div>
                  <div className="text-xs">{formatFileSize(doc.size)}</div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <div className="tabular-nums">
                    {formatCalendarDate(doc.createdAt.slice(0, 10))}
                  </div>
                  {doc.uploadedBy && (
                    <div className="text-xs">{doc.uploadedBy}</div>
                  )}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("employees.documents.open")}
                    onClick={() => open(doc)}
                  >
                    <DownloadIcon className="size-4" />
                  </Button>
                  {actions.canManage && (
                    <EditDelete
                      editLabel={t("employees.documents.edit")}
                      onEdit={() => actions.editDocument(doc)}
                      onDelete={() =>
                        actions.confirmDelete(
                          t("employees.documents.delete_title", {
                            name: doc.title,
                          }),
                          t("employees.documents.delete_text"),
                          () => deleteEmployeeDocument(doc.uniqueId)
                        )
                      }
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  )
}

export function QualificationsPanel({
  qualifications,
  actions,
}: {
  qualifications: Qualification[]
  actions: RecordActions
}) {
  const { t, i18n } = useTranslation()
  return (
    <Panel
      title={t("employees.qualifications.title")}
      description={t("employees.qualifications.text")}
      action={
        actions.canManage && (
          <Button onClick={() => actions.editQualification()}>
            <PlusIcon />
            {t("employees.qualifications.add")}
          </Button>
        )
      }
    >
      {qualifications.length === 0 ? (
        <Empty>{t("employees.qualifications.none")}</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("employees.fields.level")}</TableHead>
              <TableHead>{t("employees.fields.qualificationTitle")}</TableHead>
              <TableHead>{t("employees.fields.institution")}</TableHead>
              <TableHead>{t("employees.fields.awardYear")}</TableHead>
              <TableHead>{t("employees.fields.grade")}</TableHead>
              <TableHead>{t("employees.fields.certificate")}</TableHead>
              <TableHead>{t("employees.qualifications.verified")}</TableHead>
              {actions.canManage && (
                <TableHead className="text-right">
                  {t("rbac.actions")}
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {qualifications.map((q) => (
              <TableRow key={q.uniqueId}>
                <TableCell>{t(`employees.values.${q.level}`)}</TableCell>
                <TableCell>
                  <div className="font-medium">{q.title}</div>
                  {q.fieldOfStudy && (
                    <div className="text-xs text-muted-foreground">
                      {q.fieldOfStudy}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <div>{q.institution}</div>
                  {q.country !== "TZ" && (
                    <div className="text-xs text-muted-foreground">
                      {countryName(q.country, i18n.language)}
                    </div>
                  )}
                </TableCell>
                <TableCell className="tabular-nums">
                  {q.awardYear ?? "—"}
                </TableCell>
                <TableCell>{q.grade ?? "—"}</TableCell>
                <TableCell className="max-w-40 truncate">
                  {q.document?.title ?? "—"}
                </TableCell>
                <TableCell>
                  {q.isVerified ? (
                    <span className="inline-flex items-center gap-1 text-sm">
                      <BadgeCheckIcon className="size-4 text-primary" />
                      <span>
                        {formatCalendarDate(q.verifiedAt?.slice(0, 10))}
                        {q.verifiedBy && (
                          <span className="block text-xs text-muted-foreground">
                            {q.verifiedBy}
                          </span>
                        )}
                      </span>
                    </span>
                  ) : (
                    <Badge variant="outline">
                      {t("employees.qualifications.unverified")}
                    </Badge>
                  )}
                </TableCell>
                {actions.canManage && (
                  <TableCell className="text-right whitespace-nowrap">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        actions.run(() =>
                          setQualificationVerified(q.uniqueId, !q.isVerified)
                        )
                      }
                    >
                      {q.isVerified
                        ? t("employees.qualifications.unverify")
                        : t("employees.qualifications.verify")}
                    </Button>
                    <EditDelete
                      editLabel={t("employees.qualifications.edit")}
                      onEdit={() => actions.editQualification(q)}
                      onDelete={() =>
                        actions.confirmDelete(
                          t("employees.qualifications.delete_title", {
                            name: q.title,
                          }),
                          t("employees.qualifications.delete_text"),
                          () => deleteQualification(q.uniqueId)
                        )
                      }
                    />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  )
}

export function LicencesPanel({
  licences,
  actions,
}: {
  licences: Licence[]
  actions: RecordActions
}) {
  const { t } = useTranslation()
  return (
    <Panel
      title={t("employees.licences.title")}
      description={t("employees.licences.text")}
      action={
        actions.canManage && (
          <Button onClick={() => actions.editLicence()}>
            <PlusIcon />
            {t("employees.licences.add")}
          </Button>
        )
      }
    >
      {licences.length === 0 ? (
        <Empty>{t("employees.licences.none")}</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("employees.fields.licenceName")}</TableHead>
              <TableHead>{t("employees.fields.issuingBody")}</TableHead>
              <TableHead>{t("employees.fields.licenceNumber")}</TableHead>
              <TableHead>{t("employees.fields.issuedOn")}</TableHead>
              <TableHead>{t("employees.fields.expiresOn")}</TableHead>
              <TableHead>{t("employees.fields.licenceCopy")}</TableHead>
              {actions.canManage && (
                <TableHead className="text-right">
                  {t("rbac.actions")}
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {licences.map((l) => (
              <TableRow key={l.uniqueId}>
                <TableCell className="font-medium">{l.name}</TableCell>
                <TableCell>{l.issuingBody}</TableCell>
                <TableCell className="font-mono text-xs">
                  {l.licenceNumber ?? "—"}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatCalendarDate(l.issuedOn)}
                </TableCell>
                <TableCell>
                  <ExpiryCell date={l.expiresOn} status={l.expiryStatus} />
                </TableCell>
                <TableCell className="max-w-40 truncate">
                  {l.document?.title ?? "—"}
                </TableCell>
                {actions.canManage && (
                  <TableCell className="text-right whitespace-nowrap">
                    <EditDelete
                      editLabel={t("employees.licences.edit")}
                      onEdit={() => actions.editLicence(l)}
                      onDelete={() =>
                        actions.confirmDelete(
                          t("employees.licences.delete_title", {
                            name: l.name,
                          }),
                          t("employees.licences.delete_text"),
                          () => deleteLicence(l.uniqueId)
                        )
                      }
                    />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  )
}

export function WorkStatusPanel({
  periods,
  actions,
}: {
  periods: WorkStatusPeriod[]
  actions: RecordActions
}) {
  const { t } = useTranslation()
  return (
    <Panel
      title={t("employees.work_status.title")}
      description={t("employees.work_status.text")}
      action={
        actions.canManage && (
          <Button variant="outline" onClick={() => actions.editWorkStatus()}>
            <PlusIcon />
            {t("employees.work_status.add")}
          </Button>
        )
      }
    >
      {periods.length === 0 ? (
        <Empty>{t("employees.work_status.none")}</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("employees.fields.workStatus")}</TableHead>
              <TableHead>{t("employees.fields.startDate")}</TableHead>
              <TableHead>{t("employees.fields.endDate")}</TableHead>
              <TableHead>{t("employees.fields.note")}</TableHead>
              {actions.canManage && (
                <TableHead className="text-right">
                  {t("rbac.actions")}
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {periods.map((p) => (
              <TableRow key={p.uniqueId}>
                <TableCell>
                  <span className="inline-flex items-center gap-2">
                    {t(`employees.values.${p.status}`)}
                    {p.isCurrent && <Badge>{t("employees.current")}</Badge>}
                  </span>
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatCalendarDate(p.startDate)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {p.endDate
                    ? formatCalendarDate(p.endDate)
                    : t("employees.work_status.open_ended")}
                </TableCell>
                <TableCell className="max-w-64 truncate text-muted-foreground">
                  {p.note ?? "—"}
                </TableCell>
                {actions.canManage && (
                  <TableCell className="text-right whitespace-nowrap">
                    <EditDelete
                      editLabel={t("employees.work_status.edit")}
                      onEdit={() => actions.editWorkStatus(p)}
                      onDelete={() =>
                        actions.confirmDelete(
                          t("employees.work_status.delete_title"),
                          t("employees.work_status.delete_text"),
                          () => deleteWorkStatus(p.uniqueId)
                        )
                      }
                    />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  )
}
