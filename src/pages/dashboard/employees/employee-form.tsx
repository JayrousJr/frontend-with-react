import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Link, useLoaderData, useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { z } from "zod"

import { ComboboxField } from "@/components/form/combobox-field"
import {
  DATE_PATTERN,
  NONE,
  fromNone,
  refOptions,
} from "@/components/form/refs"
import { SwitchField } from "@/components/form/form-kit"
import { TextField } from "@/components/form/text-field"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { countryOptions } from "@/lib/countries"
import { showSaveError } from "@/lib/form-errors"
import { todayIso } from "@/lib/format"
import { ROUTES } from "@/routes/routeConstants"
import {
  EMPLOYMENT_TYPES,
  GENDERS,
  MARITAL_STATUSES,
  PENSION_SCHEMES,
  createEmployee,
  findDuplicates,
  updateEmployee,
  type DuplicateMatch,
  type Employee,
  type EmploymentType,
  type Gender,
  type MaritalStatus,
  type PensionScheme,
  type ProfileInput,
} from "@/services/employees"
import { employeePath } from "./utils"
import type { EmployeeFormData } from "./loader"
import { EmployeeStatusBadge } from "./shared"
import { formatNida, formatTin, useValueOptions } from "./utils"

/** Every field the form has, as the server names them in errors. */
const SERVER_FIELDS = [
  "employeeNumber",
  "firstName",
  "middleName",
  "lastName",
  "preferredName",
  "dateOfBirth",
  "gender",
  "maritalStatus",
  "nationality",
  "nidaNumber",
  "passportNumber",
  "tin",
  "pensionScheme",
  "pensionNumber",
  "heslbIndexNumber",
  "phone",
  "personalEmail",
  "workEmail",
  "residentialAddress",
  "postalAddress",
  "bankName",
  "bankBranch",
  "bankAccountName",
  "bankAccountNumber",
  "heslbBeneficiary",
  "employment.positionUniqueId",
  "employment.employmentType",
  "employment.hireDate",
  "employment.probationEndDate",
  "employment.workLocationUniqueId",
  "employment.costCentreUniqueId",
  "employment.appointmentAuthority",
] as const

/** The profile fields, in the order the form sends them. */
const PROFILE_FIELDS = SERVER_FIELDS.filter(
  (f) => !f.startsWith("employment.")
) as Exclude<(typeof SERVER_FIELDS)[number], `employment.${string}`>[]

const IDENTIFIERS = [
  "nidaNumber",
  "passportNumber",
  "tin",
  "pensionNumber",
  "heslbIndexNumber",
  "bankAccountNumber",
] as const

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <FieldGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {children}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

const digits = (v: string) => v.replace(/[-\s]/g, "")

function useSchema(editing: boolean) {
  const { t } = useTranslation()
  return useMemo(() => {
    const required = t("validation.required")
    const text = (max: number) =>
      z.string().trim().max(max, t("systemSettings.errors.too_long", { max }))
    const email = text(200).refine(
      (v) => !v || z.email().safeParse(v).success,
      t("validation.email")
    )
    const date = z.string().regex(DATE_PATTERN, t("organisation.errors.date"))
    const optionalDate = z
      .string()
      .refine((v) => !v || DATE_PATTERN.test(v), t("organisation.errors.date"))
    return z
      .object({
        employeeNumber: text(30),
        firstName: text(100).min(1, required),
        middleName: text(100),
        lastName: text(100).min(1, required),
        preferredName: text(100),
        dateOfBirth: date,
        gender: z.string(),
        maritalStatus: z.string(),
        nationality: z.string().length(2, required),
        nidaNumber: text(30).refine(
          (v) => !v || /^\d{20}$/.test(digits(v)),
          t("employees.errors.nida")
        ),
        passportNumber: text(20),
        tin: text(15).refine(
          (v) => !v || /^\d{9}$/.test(digits(v)),
          t("systemSettings.errors.tin")
        ),
        pensionScheme: z.string(),
        pensionNumber: text(30),
        heslbIndexNumber: text(30),
        phone: text(30),
        personalEmail: email,
        workEmail: email,
        residentialAddress: text(500),
        postalAddress: text(500),
        bankName: text(100),
        bankBranch: text(100),
        bankAccountName: text(200),
        bankAccountNumber: text(40).refine(
          (v) => !v || /^[A-Za-z0-9]{5,34}$/.test(digits(v)),
          t("employees.errors.bank_account")
        ),
        heslbBeneficiary: z.boolean(),
        employment: z.object({
          positionUniqueId: editing ? z.string() : z.string().min(1, required),
          employmentType: editing ? z.string() : z.string().min(1, required),
          hireDate: editing ? z.string() : date,
          probationEndDate: optionalDate,
          workLocationUniqueId: z.string(),
          costCentreUniqueId: z.string(),
          appointmentAuthority: text(200),
        }),
      })
      .refine((v) => !v.pensionNumber || v.pensionScheme !== NONE, {
        path: ["pensionScheme"],
        message: t("employees.errors.pension_scheme"),
      })
      .refine((v) => !v.bankAccountNumber || v.bankName.trim() !== "", {
        path: ["bankName"],
        message: t("employees.errors.bank_name"),
      })
  }, [t, editing])
}

type Schema = ReturnType<typeof useSchema>
type Values = z.input<Schema>

function initialValues(employee: Employee | null): Values {
  const e = employee
  return {
    employeeNumber: e?.employeeNumber ?? "",
    firstName: e?.firstName ?? "",
    middleName: e?.middleName ?? "",
    lastName: e?.lastName ?? "",
    preferredName: e?.preferredName ?? "",
    dateOfBirth: e?.dateOfBirth ?? "",
    gender: e?.gender ?? NONE,
    maritalStatus: e?.maritalStatus ?? NONE,
    nationality: e?.nationality ?? "TZ",
    nidaNumber: formatNida(e?.nidaNumber ?? null) ?? "",
    passportNumber: e?.passportNumber ?? "",
    tin: formatTin(e?.tin ?? null) ?? "",
    pensionScheme: e?.pensionScheme ?? NONE,
    pensionNumber: e?.pensionNumber ?? "",
    heslbIndexNumber: e?.heslbIndexNumber ?? "",
    phone: e?.phone ?? "",
    personalEmail: e?.personalEmail ?? "",
    workEmail: e?.workEmail ?? "",
    residentialAddress: e?.residentialAddress ?? "",
    postalAddress: e?.postalAddress ?? "",
    bankName: e?.bankName ?? "",
    bankBranch: e?.bankBranch ?? "",
    bankAccountName: e?.bankAccountName ?? "",
    bankAccountNumber: e?.bankAccountNumber ?? "",
    heslbBeneficiary: e?.heslbBeneficiary ?? false,
    employment: {
      positionUniqueId: "",
      employmentType: "PERMANENT",
      hireDate: todayIso(),
      probationEndDate: "",
      workLocationUniqueId: NONE,
      costCentreUniqueId: NONE,
      appointmentAuthority: "",
    },
  }
}

/** The profile as the API takes it: blanks as null. */
function toProfile(values: Values): ProfileInput {
  const blank = (v: string) => (v.trim() === "" ? null : v.trim())
  return {
    employeeNumber: blank(values.employeeNumber),
    firstName: values.firstName.trim(),
    middleName: blank(values.middleName),
    lastName: values.lastName.trim(),
    preferredName: blank(values.preferredName),
    dateOfBirth: values.dateOfBirth,
    gender: fromNone(values.gender) as Gender | null,
    maritalStatus: fromNone(values.maritalStatus) as MaritalStatus | null,
    nationality: values.nationality,
    nidaNumber: blank(values.nidaNumber),
    passportNumber: blank(values.passportNumber),
    tin: blank(values.tin),
    pensionScheme: fromNone(values.pensionScheme) as PensionScheme | null,
    pensionNumber: blank(values.pensionNumber),
    heslbIndexNumber: blank(values.heslbIndexNumber),
    phone: blank(values.phone),
    personalEmail: blank(values.personalEmail),
    workEmail: blank(values.workEmail),
    residentialAddress: blank(values.residentialAddress),
    postalAddress: blank(values.postalAddress),
    bankName: blank(values.bankName),
    bankBranch: blank(values.bankBranch),
    bankAccountName: blank(values.bankAccountName),
    bankAccountNumber: blank(digits(values.bankAccountNumber)),
    heslbBeneficiary: values.heslbBeneficiary,
  }
}

function DuplicatesDialog({
  matches,
  onClose,
  onConfirm,
}: {
  matches: DuplicateMatch[]
  onClose: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  const blocking = matches.some((m) =>
    m.reasons.some((r) => r !== "SAME_NAME_AND_BIRTH_DATE")
  )
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("employees.duplicates.title")}</DialogTitle>
          <DialogDescription>
            {blocking
              ? t("employees.duplicates.blocking")
              : t("employees.duplicates.text")}
          </DialogDescription>
        </DialogHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("employees.fields.employeeNumber")}</TableHead>
              <TableHead>{t("employees.fields.name")}</TableHead>
              <TableHead>{t("rbac.status")}</TableHead>
              <TableHead>{t("employees.duplicates.match")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {matches.map((m) => (
              <TableRow key={m.employee.uniqueId}>
                <TableCell className="font-mono text-xs">
                  {m.employee.employeeNumber}
                </TableCell>
                <TableCell>
                  <Link
                    to={employeePath(m.employee.uniqueId)}
                    target="_blank"
                    className="font-medium hover:underline"
                  >
                    {m.employee.fullName}
                  </Link>
                </TableCell>
                <TableCell>
                  <EmployeeStatusBadge status={m.status} />
                </TableCell>
                <TableCell className="whitespace-normal">
                  {m.reasons
                    .map((r) => t(`employees.duplicates.reasons.${r}`))
                    .join(", ")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {blocking ? t("actions.close") : t("actions.cancel")}
          </Button>
          {!blocking && (
            <Button onClick={onConfirm}>
              {t("employees.duplicates.confirm")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const EmployeeFormPage = () => {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { options, record } = useLoaderData() as EmployeeFormData
  const employee = record?.employee ?? null
  const editing = employee !== null
  const masked = employee?.identifiersMasked ?? false
  const schema = useSchema(editing)
  const initial = useMemo(() => initialValues(employee), [employee])
  const form = useForm<Values, unknown, z.output<Schema>>({
    resolver: zodResolver(schema),
    defaultValues: initial,
  })
  const [duplicates, setDuplicates] = useState<DuplicateMatch[] | null>(null)
  const valueOptions = useValueOptions()
  const countries = useMemo(
    () => countryOptions(i18n.language),
    [i18n.language]
  )

  async function save(values: Values, confirmed: boolean) {
    const profile = toProfile(values)
    try {
      const identityChanged =
        !editing ||
        (["firstName", "middleName", "lastName", "dateOfBirth"] as const).some(
          (f) => values[f] !== initial[f]
        )
      if (!confirmed && identityChanged) {
        const matches = await findDuplicates({
          firstName: profile.firstName,
          middleName: profile.middleName,
          lastName: profile.lastName,
          dateOfBirth: profile.dateOfBirth,
          nationality: profile.nationality,
          nidaNumber: masked ? null : profile.nidaNumber,
          passportNumber: masked ? null : profile.passportNumber,
          tin: masked ? null : profile.tin,
          pensionScheme: profile.pensionScheme,
          pensionNumber: masked ? null : profile.pensionNumber,
          excludeUniqueId: employee?.uniqueId,
        })
        if (matches.length > 0) {
          setDuplicates(matches)
          return
        }
      }

      if (employee) {
        // Only what changed. Masked identifiers are never sent back.
        const changes: Parameters<typeof updateEmployee>[0] = {
          uniqueId: employee.uniqueId,
          ignorePossibleDuplicates: confirmed,
        }
        for (const field of PROFILE_FIELDS) {
          if (masked && (IDENTIFIERS as readonly string[]).includes(field))
            continue
          if (values[field] !== initial[field]) {
            ;(changes as Record<string, unknown>)[field] = profile[field]
          }
        }
        toast.success(await updateEmployee(changes))
        navigate(employeePath(employee.uniqueId))
      } else {
        const result = await createEmployee({
          ...profile,
          employment: {
            positionUniqueId: values.employment.positionUniqueId,
            employmentType: values.employment.employmentType as EmploymentType,
            hireDate: values.employment.hireDate,
            probationEndDate: values.employment.probationEndDate || null,
            workLocationUniqueId: fromNone(
              values.employment.workLocationUniqueId
            ),
            costCentreUniqueId: fromNone(values.employment.costCentreUniqueId),
            appointmentAuthority:
              values.employment.appointmentAuthority.trim() || null,
          },
          ignorePossibleDuplicates: confirmed,
        })
        toast.success(result.message)
        navigate(employeePath(result.uniqueId))
      }
    } catch (err) {
      showSaveError(form, err, SERVER_FIELDS)
    }
  }

  const { control } = form
  const none = { value: NONE, label: t("organisation.none") }
  const title = editing
    ? t("employees.edit_title", { name: employee.fullName })
    : t("employees.add")

  return (
    <form
      className="space-y-6"
      noValidate
      onSubmit={form.handleSubmit((values) => save(values, false))}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">
            {editing ? employee.employeeNumber : t("employees.form.subtitle")}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              navigate(
                editing ? employeePath(employee.uniqueId) : ROUTES.EMPLOYEES
              )
            }
          >
            {t("actions.cancel")}
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting
              ? t("actions.saving")
              : t("actions.save")}
          </Button>
        </div>
      </div>

      <Section title={t("employees.sections.personal")}>
        <TextField
          control={control}
          name="firstName"
          label={t("employees.fields.firstName")}
          autoComplete="off"
        />
        <TextField
          control={control}
          name="middleName"
          label={t("employees.fields.middleName")}
          autoComplete="off"
        />
        <TextField
          control={control}
          name="lastName"
          label={t("employees.fields.lastName")}
          autoComplete="off"
        />
        <TextField
          control={control}
          name="preferredName"
          label={t("employees.fields.preferredName")}
          autoComplete="off"
        />
        <TextField
          control={control}
          name="dateOfBirth"
          label={t("employees.fields.dateOfBirth")}
          type="date"
        />
        <ComboboxField
          control={control}
          name="nationality"
          label={t("employees.fields.nationality")}
          options={countries}
        />
        <ComboboxField
          control={control}
          name="gender"
          label={t("employees.fields.gender")}
          options={[none, ...valueOptions(GENDERS)]}
          searchable={false}
        />
        <ComboboxField
          control={control}
          name="maritalStatus"
          label={t("employees.fields.maritalStatus")}
          options={[none, ...valueOptions(MARITAL_STATUSES)]}
          searchable={false}
        />
        <TextField
          control={control}
          name="employeeNumber"
          label={t("employees.fields.employeeNumber")}
          placeholder={editing ? undefined : t("employees.form.number_auto")}
          autoComplete="off"
        />
      </Section>

      <Section
        title={t("employees.sections.identification")}
        description={masked ? t("employees.form.masked") : undefined}
      >
        <TextField
          control={control}
          name="nidaNumber"
          label={t("employees.fields.nidaNumber")}
          placeholder="19900101-12345-00001-12"
          disabled={masked}
          autoComplete="off"
        />
        <TextField
          control={control}
          name="tin"
          label={t("employees.fields.tin")}
          placeholder="123-456-789"
          disabled={masked}
          autoComplete="off"
        />
        <TextField
          control={control}
          name="passportNumber"
          label={t("employees.fields.passportNumber")}
          disabled={masked}
          autoComplete="off"
        />
        <TextField
          control={control}
          name="heslbIndexNumber"
          label={t("employees.fields.heslbIndexNumber")}
          placeholder="S0101/0012/2010"
          disabled={masked}
          autoComplete="off"
        />
        <ComboboxField
          control={control}
          name="pensionScheme"
          label={t("employees.fields.pensionScheme")}
          options={[none, ...valueOptions(PENSION_SCHEMES)]}
          searchable={false}
        />
        <TextField
          control={control}
          name="pensionNumber"
          label={t("employees.fields.pensionNumber")}
          disabled={masked}
          autoComplete="off"
        />
        <div className="sm:col-span-full">
          <SwitchField
            control={control}
            name="heslbBeneficiary"
            label={t("employees.fields.heslbBeneficiary")}
            description={t("employees.form.heslb_text")}
          />
        </div>
      </Section>

      <Section
        title={t("employees.sections.bank")}
        description={
          masked ? t("employees.form.masked") : t("employees.form.bank_text")
        }
      >
        <TextField
          control={control}
          name="bankName"
          label={t("employees.fields.bankName")}
          placeholder="NMB Bank"
        />
        <TextField
          control={control}
          name="bankBranch"
          label={t("employees.fields.bankBranch")}
        />
        <TextField
          control={control}
          name="bankAccountName"
          label={t("employees.fields.bankAccountName")}
        />
        <TextField
          control={control}
          name="bankAccountNumber"
          label={t("employees.fields.bankAccountNumber")}
          disabled={masked}
          autoComplete="off"
          inputMode="numeric"
        />
      </Section>

      <Section title={t("employees.sections.contact")}>
        <TextField
          control={control}
          name="phone"
          label={t("employees.fields.phone")}
          type="tel"
          placeholder="+255 712 345 678"
        />
        <TextField
          control={control}
          name="workEmail"
          label={t("employees.fields.workEmail")}
          type="email"
        />
        <TextField
          control={control}
          name="personalEmail"
          label={t("employees.fields.personalEmail")}
          type="email"
        />
        <TextField
          control={control}
          name="postalAddress"
          label={t("employees.fields.postalAddress")}
          placeholder="P.O. Box 9083, Dodoma"
        />
        <TextField
          control={control}
          name="residentialAddress"
          label={t("employees.fields.residentialAddress")}
        />
      </Section>

      {!editing && (
        <Section
          title={t("employees.sections.employment")}
          description={t("employees.form.employment_text")}
        >
          <ComboboxField
            control={control}
            name="employment.positionUniqueId"
            label={t("employees.fields.position")}
            options={refOptions(options.positions)}
          />
          <ComboboxField
            control={control}
            name="employment.employmentType"
            label={t("employees.fields.employmentType")}
            options={valueOptions(EMPLOYMENT_TYPES)}
            searchable={false}
          />
          <TextField
            control={control}
            name="employment.hireDate"
            label={t("employees.fields.hireDate")}
            type="date"
          />
          <TextField
            control={control}
            name="employment.probationEndDate"
            label={t("employees.fields.probationEndDate")}
            type="date"
          />
          <ComboboxField
            control={control}
            name="employment.workLocationUniqueId"
            label={t("employees.fields.workLocation")}
            options={refOptions(options.workLocations, t("organisation.none"))}
          />
          <ComboboxField
            control={control}
            name="employment.costCentreUniqueId"
            label={t("employees.fields.costCentre")}
            options={refOptions(
              options.costCentres,
              t("employees.form.from_position")
            )}
          />
          <div className="sm:col-span-full">
            <TextField
              control={control}
              name="employment.appointmentAuthority"
              label={t("employees.fields.appointmentAuthority")}
              placeholder={t("employees.form.authority_placeholder")}
            />
          </div>
        </Section>
      )}

      {duplicates && (
        <DuplicatesDialog
          matches={duplicates}
          onClose={() => setDuplicates(null)}
          onConfirm={() => {
            setDuplicates(null)
            void save(form.getValues(), true)
          }}
        />
      )}
    </form>
  )
}

export default EmployeeFormPage
