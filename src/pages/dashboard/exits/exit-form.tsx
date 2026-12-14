import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { Link, useLoaderData, useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { z } from "zod"

import { ComboboxField } from "@/components/form/combobox-field"
import { TextareaField } from "@/components/form/form-kit"
import { DATE_PATTERN } from "@/components/form/refs"
import { TextField } from "@/components/form/text-field"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table"
import { showSaveError } from "@/lib/form-errors"
import { formatCalendarDate, todayIso } from "@/lib/format"
import { SEPARATION_REASONS, type SeparationReason } from "@/services/employees"
import { createExit, updateExit } from "@/services/exits"
import { employeePath, useValueOptions } from "../employees/utils"
import type { ExitFormData } from "./loader"
import { exitPath } from "./utils"

const SERVER_FIELDS = [
  "reason",
  "noticeDate",
  "lastWorkingDay",
  "note",
] as const

/** Reasons where no notice is given; mirrors WITHOUT_NOTICE on the server. */
const WITHOUT_NOTICE: readonly SeparationReason[] = [
  "DEATH",
  "ABSCONDED",
  "DISMISSAL",
  "END_OF_CONTRACT",
]

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
}

const ExitFormPage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { employee, defaults, exit, prefill } = useLoaderData() as ExitFormData
  const valueOptions = useValueOptions()

  const schema = useMemo(
    () =>
      z
        .object({
          reason: z.string().min(1, t("validation.required")),
          noticeDate: z.string(),
          lastWorkingDay: z
            .string()
            .regex(DATE_PATTERN, t("validation.required")),
          note: z
            .string()
            .max(2000, t("systemSettings.errors.too_long", { max: 2000 })),
        })
        .superRefine((v, ctx) => {
          if (v.lastWorkingDay && v.lastWorkingDay < defaults.hireDate) {
            ctx.addIssue({
              code: "custom",
              path: ["lastWorkingDay"],
              message: t("exits.form.after_hire", {
                date: formatCalendarDate(defaults.hireDate),
              }),
            })
          }
          if (v.noticeDate && v.noticeDate > v.lastWorkingDay) {
            ctx.addIssue({
              code: "custom",
              path: ["noticeDate"],
              message: t("exits.form.notice_after_last"),
            })
          }
        }),
    [t, defaults.hireDate]
  )
  type Values = z.infer<typeof schema>

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: exit
      ? {
          reason: exit.reason,
          noticeDate: exit.noticeDate ?? "",
          lastWorkingDay: exit.lastWorkingDay,
          note: exit.note ?? "",
        }
      : {
          reason: prefill.reason ?? "",
          noticeDate: prefill.reason === "RETIREMENT" ? "" : todayIso(),
          lastWorkingDay: prefill.date ?? "",
          note: "",
        },
  })
  const { control } = form
  const [reason, noticeDate, lastWorkingDay] = useWatch({
    control,
    name: ["reason", "noticeDate", "lastWorkingDay"],
  })
  const noNotice = WITHOUT_NOTICE.includes(reason as SeparationReason)
  const given =
    !noNotice && noticeDate && lastWorkingDay
      ? daysBetween(noticeDate, lastWorkingDay)
      : null
  const shortfall =
    given === null ? null : Math.max(0, defaults.requiredNoticeDays - given)

  async function save(values: Values) {
    const input = {
      reason: values.reason as SeparationReason,
      noticeDate: noNotice ? null : values.noticeDate || null,
      lastWorkingDay: values.lastWorkingDay,
      note: values.note.trim() || null,
    }
    try {
      const result = exit
        ? await updateExit(exit.uniqueId, input)
        : await createExit(employee.uniqueId, input)
      toast.success(result.message)
      navigate(exitPath(result.data.uniqueId))
    } catch (err) {
      showSaveError(form, err, SERVER_FIELDS)
    }
  }

  const use = (date: string) =>
    form.setValue("lastWorkingDay", date, { shouldValidate: true })

  const facts: [string, React.ReactNode][] = [
    [t("exits.fields.hireDate"), formatCalendarDate(defaults.hireDate)],
    [
      t("exits.fields.requiredNotice"),
      t("contracts.days", { count: defaults.requiredNoticeDays }),
    ],
    [
      t("exits.form.contract_end"),
      defaults.contractEndDate ? (
        <span className="flex items-center justify-between gap-2">
          {formatCalendarDate(defaults.contractEndDate)}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => use(defaults.contractEndDate!)}
          >
            {t("exits.form.use")}
          </Button>
        </span>
      ) : (
        <span className="text-muted-foreground">
          {t("contracts.open_ended")}
        </span>
      ),
    ],
    [
      t("exits.form.retirement_date"),
      defaults.retirementDate ? (
        <span className="flex items-center justify-between gap-2">
          {formatCalendarDate(defaults.retirementDate)}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => use(defaults.retirementDate!)}
          >
            {t("exits.form.use")}
          </Button>
        </span>
      ) : (
        "—"
      ),
    ],
  ]

  return (
    <form className="space-y-6" noValidate onSubmit={form.handleSubmit(save)}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {exit ? t("exits.form.edit_title") : t("exits.form.new_title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {employee.fullName} · {employee.employeeNumber}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" asChild>
            <Link
              to={
                exit ? exitPath(exit.uniqueId) : employeePath(employee.uniqueId)
              }
            >
              {t("actions.cancel")}
            </Link>
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting
              ? t("actions.saving")
              : t("exits.form.save")}
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("exits.form.details")}</CardTitle>
            <CardDescription>{t("exits.form.details_text")}</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <ComboboxField
                control={control}
                name="reason"
                label={t("exits.fields.reason")}
                options={valueOptions(SEPARATION_REASONS)}
              />
              <TextField
                control={control}
                name="noticeDate"
                label={t("exits.fields.noticeDate")}
                type="date"
                disabled={noNotice}
              />
              <TextField
                control={control}
                name="lastWorkingDay"
                label={t("exits.fields.lastWorkingDay")}
                type="date"
              />
              <div className="sm:col-span-full">
                <TextareaField
                  control={control}
                  name="note"
                  label={t("exits.fields.note")}
                  rows={4}
                />
              </div>
            </FieldGroup>
            {reason && (
              <p className="mt-4 text-sm text-muted-foreground">
                {t(`exits.reason_help.${reason}`)}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("exits.form.dates")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Table>
              <TableBody>
                {facts.map(([label, value]) => (
                  <TableRow key={label}>
                    <TableCell className="text-muted-foreground">
                      {label}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {value}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {given !== null && (
              <p
                className={
                  shortfall
                    ? "text-sm text-amber-600 dark:text-amber-500"
                    : "text-sm text-muted-foreground"
                }
              >
                {shortfall
                  ? t("exits.notice.shortfall", {
                      given: t("contracts.days", { count: Math.max(0, given) }),
                      short: t("contracts.days", { count: shortfall }),
                    })
                  : t("exits.notice.enough", {
                      given: t("contracts.days", { count: given }),
                    })}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </form>
  )
}

export default ExitFormPage
