import { useState } from "react"
import { Link, useLoaderData, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { DownloadIcon, PencilIcon } from "lucide-react"

import { DetailTable } from "@/components/detail-table"
import { FormDialog } from "@/components/form/form-kit"
import { refLabel } from "@/components/form/refs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { HomeWard } from "@/components/home-ward"
import { formatCalendarDate } from "@/lib/format"
import { setMyHomeWard } from "@/services/locations"
import { ROUTES } from "@/routes/routeConstants"
import { certificatePdfPath, getPdf } from "@/services/documents"
import { PENSION_SCHEMES } from "@/services/employees"
import {
  MY_CHANGE_FIELDS,
  requestMyProfileChange,
  type MyChangeField,
  type MyProfileChangeInput,
} from "@/services/me"
import type { MyProfileData } from "./loader"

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

const GROUPS: { key: string; fields: MyChangeField[] }[] = [
  {
    key: "contact",
    fields: ["phone", "personalEmail", "residentialAddress", "postalAddress"],
  },
  {
    key: "personal",
    fields: [
      "firstName",
      "middleName",
      "lastName",
      "dateOfBirth",
      "nationality",
    ],
  },
  {
    key: "identity",
    fields: [
      "nidaNumber",
      "passportNumber",
      "tin",
      "pensionScheme",
      "pensionNumber",
      "heslbIndexNumber",
    ],
  },
  {
    key: "bank",
    fields: ["bankName", "bankBranch", "bankAccountName", "bankAccountNumber"],
  },
]

/** Asks HR to change details. Only the fields filled in are sent. */
function ChangeDialog({
  onClose,
  onDone,
}: {
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [values, setValues] = useState<MyProfileChangeInput>({})
  const [busy, setBusy] = useState(false)
  const set = (field: MyChangeField, v: string) =>
    setValues((prev) => ({ ...prev, [field]: v }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const input: MyProfileChangeInput = {}
    for (const field of MY_CHANGE_FIELDS) {
      const v = values[field]?.trim()
      if (v) input[field] = v
    }
    if (Object.keys(input).length === 0) {
      toast.error(t("me.profile.nothing"))
      return
    }
    setBusy(true)
    try {
      toast.success(await requestMyProfileChange(input))
      onDone()
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormDialog
      title={t("me.profile.change_title")}
      description={t("me.profile.change_text")}
      onClose={onClose}
      onSubmit={submit}
      isSubmitting={busy}
      submitLabel={t("me.profile.change_send")}
      wide
    >
      {GROUPS.map((group) => (
        <fieldset key={group.key} className="space-y-3">
          <legend className="text-sm font-medium">
            {t(`me.profile.groups.${group.key}`)}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {group.fields.map((field) => (
              <Field key={field}>
                <FieldLabel htmlFor={`me-${field}`}>
                  {t(`employees.fields.${field}`)}
                </FieldLabel>
                {field === "pensionScheme" ? (
                  <ComboboxSelect
                    id={`me-${field}`}
                    className="w-full"
                    value={values[field] ?? ""}
                    onValueChange={(v) => set(field, v)}
                    options={[
                      { value: "", label: t("me.profile.no_change") },
                      ...PENSION_SCHEMES.map((p) => ({
                        value: p,
                        label: t(`employees.values.${p}`),
                      })),
                    ]}
                  />
                ) : (
                  <Input
                    id={`me-${field}`}
                    type={
                      field === "dateOfBirth"
                        ? "date"
                        : field === "personalEmail"
                          ? "email"
                          : "text"
                    }
                    value={values[field] ?? ""}
                    onChange={(e) => set(field, e.target.value)}
                  />
                )}
              </Field>
            ))}
          </div>
          {group.key === "bank" && (
            <FieldDescription>{t("me.profile.bank_hint")}</FieldDescription>
          )}
        </fieldset>
      ))}
    </FormDialog>
  )
}

const MyProfilePage = () => {
  const { t } = useTranslation()
  const { profile } = useLoaderData() as MyProfileData
  const revalidator = useRevalidator()
  const [changing, setChanging] = useState(false)
  const e = profile.employee
  const value = (v: string | null) => (v ? t(`employees.values.${v}`) : null)
  const waiting = profile.changeRequests.some((r) => r.status === "PENDING")

  async function download(uniqueId: string) {
    try {
      await getPdf(certificatePdfPath(uniqueId), "download")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {e.fullName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {[e.employeeNumber, e.position?.name, e.orgUnit?.name]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Button onClick={() => setChanging(true)} disabled={waiting}>
          <PencilIcon />
          {t("me.profile.change")}
        </Button>
      </div>

      {!e.homeWard && (
        <Alert>
          <AlertDescription>{t("locations.missing")}</AlertDescription>
        </Alert>
      )}

      {waiting && (
        <Alert>
          <AlertDescription>
            {t("me.profile.waiting")}{" "}
            <Link to={ROUTES.MY_REQUESTS} className="font-medium underline">
              {t("me.profile.see_requests")}
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title={t("employees.sections.employment")}>
          <DetailTable
            rows={[
              {
                label: t("employees.fields.employer"),
                value: e.employer ? refLabel(e.employer) : null,
              },
              {
                label: t("employees.fields.orgUnit"),
                value: e.orgUnit?.name,
              },
              {
                label: t("employees.fields.position"),
                value: e.position?.name,
              },
              {
                label: t("employees.fields.workLocation"),
                value: e.workLocation?.name,
              },
              {
                label: t("employees.fields.manager"),
                value: e.manager?.fullName,
              },
              {
                label: t("employees.fields.employmentType"),
                value: value(e.employmentType),
              },
              {
                label: t("employees.fields.hireDate"),
                value: formatCalendarDate(e.hireDate),
              },
              {
                label: t("employees.fields.probationEndDate"),
                value: e.probationEndDate
                  ? formatCalendarDate(e.probationEndDate)
                  : null,
                hidden: !e.probationEndDate,
              },
              {
                label: t("employees.fields.lastDay"),
                value: formatCalendarDate(e.endDate),
                hidden: !e.endDate,
              },
            ]}
          />
        </Panel>

        <Panel title={t("me.profile.groups.contact")}>
          <DetailTable
            rows={[
              { label: t("employees.fields.workEmail"), value: e.workEmail },
              { label: t("employees.fields.phone"), value: e.phone },
              {
                label: t("employees.fields.personalEmail"),
                value: e.personalEmail,
              },
              {
                label: t("employees.fields.residentialAddress"),
                value: e.residentialAddress,
              },
              {
                label: t("employees.fields.postalAddress"),
                value: e.postalAddress,
              },
              {
                label: t("locations.home"),
                value: (
                  <HomeWard
                    ward={e.homeWard ?? null}
                    canEdit
                    save={setMyHomeWard}
                    onSaved={() => void revalidator.revalidate()}
                  />
                ),
              },
            ]}
          />
        </Panel>

        <Panel title={t("employees.sections.personal")}>
          <DetailTable
            rows={[
              { label: t("employees.fields.firstName"), value: e.firstName },
              { label: t("employees.fields.middleName"), value: e.middleName },
              { label: t("employees.fields.lastName"), value: e.lastName },
              {
                label: t("employees.fields.dateOfBirth"),
                value: formatCalendarDate(e.dateOfBirth),
              },
              { label: t("employees.fields.gender"), value: value(e.gender) },
              {
                label: t("employees.fields.nationality"),
                value: e.nationality,
              },
            ]}
          />
        </Panel>

        <Panel
          title={t("me.profile.groups.identity_bank")}
          description={t("me.profile.masked")}
        >
          <DetailTable
            rows={[
              { label: t("employees.fields.nidaNumber"), value: e.nidaNumber },
              { label: t("employees.fields.tin"), value: e.tin },
              {
                label: t("employees.fields.pensionScheme"),
                value: value(e.pensionScheme),
              },
              {
                label: t("employees.fields.pensionNumber"),
                value: e.pensionNumber,
              },
              { label: t("employees.fields.bankName"), value: e.bankName },
              {
                label: t("employees.fields.bankAccountNumber"),
                value: e.bankAccountNumber,
              },
            ]}
          />
        </Panel>
      </div>

      <Panel
        title={t("me.profile.letters")}
        description={t("me.profile.letters_text")}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("me.profile.letter")}</TableHead>
              <TableHead>{t("me.profile.issued")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {profile.letters.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="py-6 text-center text-muted-foreground"
                >
                  {t("me.profile.no_letters")}
                </TableCell>
              </TableRow>
            )}
            {profile.letters.map((l) => (
              <TableRow key={l.recordUniqueId}>
                <TableCell>{t(`me.profile.kinds.${l.kind}`)}</TableCell>
                <TableCell className="tabular-nums">
                  {formatCalendarDate(l.issuedOn)}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void download(l.recordUniqueId)}
                  >
                    <DownloadIcon />
                    {t("me.download")}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>

      {changing && (
        <ChangeDialog
          onClose={() => setChanging(false)}
          onDone={() => void revalidator.revalidate()}
        />
      )}
    </div>
  )
}

export default MyProfilePage
