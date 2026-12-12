import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import {
  CalendarPlusIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"
import { z } from "zod"

import { FormDialog } from "@/components/form/form-kit"
import { DATE_PATTERN } from "@/components/form/refs"
import { TextField } from "@/components/form/text-field"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { showSaveError } from "@/lib/form-errors"
import { formatCalendarDate } from "@/lib/format"
import {
  addStandardHolidays,
  countWorkingDays,
  createPublicHoliday,
  deletePublicHoliday,
  updatePublicHoliday,
  type PublicHoliday,
  type WorkingDays,
} from "@/services/records"
import type { OrganisationActions } from "./organisation"

function weekday(date: string, locale: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(locale, {
    weekday: "long",
  })
}

export function HolidayDialog({
  holiday,
  year,
  onClose,
  onSaved,
}: {
  holiday?: PublicHoliday
  year: number
  onClose: () => void
  onSaved: () => void | Promise<void>
}) {
  const { t } = useTranslation()
  const schema = useMemo(
    () =>
      z.object({
        date: z.string().regex(DATE_PATTERN, t("organisation.errors.date")),
        name: z
          .string()
          .trim()
          .min(1, t("validation.required"))
          .max(200, t("systemSettings.errors.too_long", { max: 200 })),
      }),
    [t]
  )
  type Values = z.infer<typeof schema>
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: holiday?.date ?? `${year}-01-01`,
      name: holiday?.name ?? "",
    },
  })

  async function submit(values: Values) {
    try {
      toast.success(
        holiday
          ? await updatePublicHoliday({ uniqueId: holiday.uniqueId, ...values })
          : await createPublicHoliday(values)
      )
      onClose()
      await onSaved()
    } catch (err) {
      showSaveError(form, err, ["date", "name"])
    }
  }

  return (
    <FormDialog
      title={
        holiday
          ? t("organisation.calendar.edit")
          : t("organisation.calendar.add")
      }
      onClose={onClose}
      onSubmit={form.handleSubmit(submit)}
      isSubmitting={form.formState.isSubmitting}
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <TextField
          control={form.control}
          name="date"
          label={t("organisation.calendar.date")}
          type="date"
        />
        <TextField
          control={form.control}
          name="name"
          label={t("organisation.fields.name")}
        />
      </div>
    </FormDialog>
  )
}

/** Counts working days between two dates, as leave will. */
function WorkingDaysCounter() {
  const { t } = useTranslation()
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [result, setResult] = useState<WorkingDays | null>(null)
  const [busy, setBusy] = useState(false)

  async function count() {
    setBusy(true)
    try {
      setResult(await countWorkingDays(from, to))
    } catch (err) {
      setResult(null)
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("organisation.calendar.counter")}</CardTitle>
        <CardDescription>
          {t("organisation.calendar.counter_text")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            void count()
          }}
        >
          <Field className="w-44">
            <FieldLabel htmlFor="count-from">
              {t("organisation.calendar.from")}
            </FieldLabel>
            <Input
              id="count-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field className="w-44">
            <FieldLabel htmlFor="count-to">
              {t("organisation.calendar.to")}
            </FieldLabel>
            <Input
              id="count-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
          <Button
            type="submit"
            variant="outline"
            disabled={!from || !to || busy}
          >
            {t("organisation.calendar.count")}
          </Button>
        </form>
        {result && (
          <p className="text-sm">
            {t("organisation.calendar.result", {
              count: result.workingDays,
              holidays: result.holidays.length,
            })}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export function CalendarTab({
  year,
  holidays,
  actions,
  onAdd,
  onEdit,
}: {
  year: number
  holidays: PublicHoliday[]
  actions: OrganisationActions
  onAdd: () => void
  onEdit: (holiday: PublicHoliday) => void
}) {
  const { t, i18n } = useTranslation()
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("organisation.calendar.title", { year })}</CardTitle>
          <CardDescription>{t("organisation.calendar.text")}</CardDescription>
          <CardAction className="flex flex-wrap gap-2">
            <div className="flex items-center">
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("organisation.calendar.previous")}
                onClick={() => actions.setParams({ year: String(year - 1) })}
              >
                <ChevronLeftIcon className="size-4" />
              </Button>
              <span className="w-12 text-center text-sm font-medium tabular-nums">
                {year}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("organisation.calendar.next")}
                onClick={() => actions.setParams({ year: String(year + 1) })}
              >
                <ChevronRightIcon className="size-4" />
              </Button>
            </div>
            {actions.canManage && (
              <>
                <Button
                  variant="outline"
                  onClick={() => actions.run(() => addStandardHolidays(year))}
                >
                  <CalendarPlusIcon />
                  {t("organisation.calendar.add_standard")}
                </Button>
                <Button onClick={onAdd}>
                  <PlusIcon />
                  {t("organisation.calendar.add")}
                </Button>
              </>
            )}
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("organisation.calendar.date")}</TableHead>
                  <TableHead>{t("organisation.calendar.day")}</TableHead>
                  <TableHead>{t("organisation.fields.name")}</TableHead>
                  {actions.canManage && (
                    <TableHead className="text-right">
                      {t("rbac.actions")}
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {holidays.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="h-20 text-center text-muted-foreground"
                    >
                      {t("organisation.calendar.empty")}
                    </TableCell>
                  </TableRow>
                )}
                {holidays.map((holiday) => (
                  <TableRow key={holiday.uniqueId}>
                    <TableCell className="tabular-nums">
                      {formatCalendarDate(holiday.date)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {weekday(holiday.date, i18n.language)}
                    </TableCell>
                    <TableCell>{holiday.name}</TableCell>
                    {actions.canManage && (
                      <TableCell className="text-right whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t("organisation.calendar.edit")}
                          onClick={() => onEdit(holiday)}
                        >
                          <PencilIcon className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          aria-label={t("rbac.delete")}
                          onClick={() =>
                            actions.confirmDelete(
                              t("organisation.calendar.delete_title", {
                                name: holiday.name,
                              }),
                              t("organisation.calendar.delete_text"),
                              () => deletePublicHoliday(holiday.uniqueId)
                            )
                          }
                        >
                          <Trash2Icon className="size-4" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <WorkingDaysCounter />
    </div>
  )
}
