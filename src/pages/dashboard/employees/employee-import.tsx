import { useState } from "react"
import { Link, useLoaderData } from "react-router"
import { useTranslation } from "react-i18next"
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  DownloadIcon,
  FileUpIcon,
  XCircleIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatFileSize } from "@/lib/format"
import { ROUTES } from "@/routes/routeConstants"
import {
  importEmployees,
  type ImportColumns,
  type ImportResult,
} from "@/services/records"

/** A sample row under the template's header, so the format is clear. */
const SAMPLE: Record<string, string> = {
  firstName: "Asha",
  lastName: "Mwakyusa",
  dateOfBirth: "1992-03-14",
  positionCode: "ACC",
  hireDate: "2026-07-01",
  employmentType: "PERMANENT",
  gender: "FEMALE",
  nationality: "TZ",
  phone: "+255712345678",
}

function downloadTemplate(columns: string[]) {
  const quote = (v: string) =>
    /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
  const csv = [
    columns.join(","),
    columns.map((c) => quote(SAMPLE[c] ?? "")).join(","),
  ].join("\r\n")
  const url = URL.createObjectURL(
    new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" })
  )
  const link = document.createElement("a")
  link.href = url
  link.download = "employee-import-template.csv"
  link.click()
  URL.revokeObjectURL(url)
}

const EmployeeImportPage = () => {
  const { t } = useTranslation()
  const columns = useLoaderData() as ImportColumns
  const [file, setFile] = useState<File | null>(null)
  const [csv, setCsv] = useState<string | null>(null)
  const [ignoreDuplicates, setIgnoreDuplicates] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [busy, setBusy] = useState<"check" | "import" | null>(null)

  async function pick(next: File | null) {
    setResult(null)
    setFile(next)
    setCsv(next ? await next.text() : null)
  }

  async function run(dryRun: boolean) {
    if (!csv) return
    setBusy(dryRun ? "check" : "import")
    try {
      const outcome = await importEmployees(csv, dryRun, ignoreDuplicates)
      setResult(outcome)
      if (outcome.saved) toast.success(outcome.message)
      else if (outcome.errorRows > 0) toast.error(outcome.message)
      else toast.info(outcome.message)
    } catch (err) {
      setResult(null)
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(null)
    }
  }

  const required = columns.columns.slice(0, columns.requiredCount)
  const optional = columns.columns.slice(columns.requiredCount)
  const ready = result && !result.saved && result.errorRows === 0

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-2" asChild>
          <Link to={ROUTES.EMPLOYEES}>
            <ArrowLeftIcon />
            {t("employees.title")}
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("employees.import.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("employees.import.subtitle", { max: columns.maxRows })}
          </p>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("employees.import.file_title")}</CardTitle>
            <CardDescription>{t("employees.import.file_text")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <Button
              variant="outline"
              onClick={() => downloadTemplate(columns.columns)}
            >
              <DownloadIcon />
              {t("employees.import.template")}
            </Button>
            <Field>
              <FieldLabel htmlFor="import-file">
                {t("employees.import.file")}
              </FieldLabel>
              <Input
                id="import-file"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => void pick(e.target.files?.[0] ?? null)}
              />
              {file && (
                <FieldDescription>
                  {file.name} · {formatFileSize(file.size)}
                </FieldDescription>
              )}
            </Field>
            <Field orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor="import-ignore">
                  {t("employees.import.ignore_duplicates")}
                </FieldLabel>
                <FieldDescription>
                  {t("employees.import.ignore_duplicates_text")}
                </FieldDescription>
              </FieldContent>
              <Switch
                id="import-ignore"
                checked={ignoreDuplicates}
                onCheckedChange={(v) => {
                  setIgnoreDuplicates(v)
                  setResult(null)
                }}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!csv || busy !== null}
                onClick={() => run(true)}
              >
                {busy === "check"
                  ? t("employees.import.checking")
                  : t("employees.import.check")}
              </Button>
              <Button
                disabled={!ready || busy !== null}
                onClick={() => run(false)}
              >
                <FileUpIcon />
                {busy === "import"
                  ? t("employees.import.importing")
                  : t("employees.import.import", {
                      count: result?.totalRows ?? 0,
                    })}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("employees.import.all_or_nothing")}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("employees.import.columns_title")}</CardTitle>
            <CardDescription>
              {t("employees.import.columns_text")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("employees.import.column")}</TableHead>
                  <TableHead>{t("employees.import.required")}</TableHead>
                  <TableHead>{t("employees.import.format")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...required, ...optional].map((column) => (
                  <TableRow key={column}>
                    <TableCell className="font-mono text-xs">
                      {column}
                    </TableCell>
                    <TableCell>
                      {required.includes(column) ? (
                        <Badge>{t("employees.import.yes")}</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">
                      {t(`employees.import.formats.${column}`, {
                        defaultValue: "",
                      })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {result.errorRows > 0 ? (
                <XCircleIcon className="size-5 text-destructive" />
              ) : (
                <CheckCircle2Icon className="size-5 text-primary" />
              )}
              {result.message}
            </CardTitle>
            <CardDescription>
              {result.saved
                ? t("employees.import.saved_text")
                : result.errorRows > 0
                  ? t("employees.import.errors_text")
                  : t("employees.import.ready_text")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">
                    {t("employees.import.line")}
                  </TableHead>
                  <TableHead>{t("employees.fields.name")}</TableHead>
                  <TableHead>{t("employees.fields.employeeNumber")}</TableHead>
                  <TableHead>{t("employees.import.problems")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.rows.map((row) => (
                  <TableRow
                    key={row.line}
                    className={
                      row.errors.length > 0 ? "bg-destructive/5" : undefined
                    }
                  >
                    <TableCell className="tabular-nums">{row.line}</TableCell>
                    <TableCell className="font-medium">
                      {row.name || "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {row.employeeNumber ?? "—"}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {row.errors.length === 0 ? (
                        <span className="text-muted-foreground">
                          {t("employees.import.row_ok")}
                        </span>
                      ) : (
                        <ul className="space-y-1">
                          {row.errors.map((error, i) => (
                            <li key={i} className="text-sm">
                              {error.column && (
                                <span className="mr-2 font-mono text-xs text-muted-foreground">
                                  {error.column}
                                </span>
                              )}
                              {error.message}
                            </li>
                          ))}
                        </ul>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {result.saved && (
              <div className="mt-4">
                <Button variant="outline" asChild>
                  <Link to={ROUTES.EMPLOYEES}>
                    {t("employees.import.view_list")}
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default EmployeeImportPage
