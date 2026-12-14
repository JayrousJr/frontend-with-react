import { useEffect, useRef, useState } from "react"
import { Link, useLoaderData } from "react-router"
import { useTranslation } from "react-i18next"
import {
  CheckCircle2Icon,
  DownloadIcon,
  FileUpIcon,
  ListIcon,
  XCircleIcon,
} from "lucide-react"
import { toast } from "sonner"

import { FileUpload, type UploadHandlerOptions } from "@/components/file-upload"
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
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  downloadTemplate,
  runImport,
  toBase64,
  type ImportResult,
} from "@/services/imports"
import type { ImportData } from "./loader"
import { AFTER_IMPORT } from "./utils"

const MAX_BYTES = 10 * 1024 * 1024

const ImportPage = () => {
  const { t } = useTranslation()
  const { info } = useLoaderData() as ImportData
  const [file, setFile] = useState<string | null>(null)
  const [ignoreDuplicates, setIgnoreDuplicates] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [busy, setBusy] = useState<"check" | "import" | "template" | null>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const employees = info.kind === "EMPLOYEES"
  const after = AFTER_IMPORT[info.kind]

  // The outcome renders above the form; bring it into view after each run.
  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [result])

  /** Reads the file in the browser; the bar follows the read. */
  function read(next: File, { onProgress, signal }: UploadHandlerOptions) {
    setResult(null)
    setFile(null)
    return new Promise<void>((resolve, reject) => {
      const reader = new FileReader()
      signal.addEventListener("abort", () => reader.abort())
      reader.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.round((event.loaded / event.total) * 100))
        }
      }
      reader.onload = () => {
        setFile(toBase64(reader.result as ArrayBuffer))
        resolve()
      }
      reader.onerror = () => reject(new Error(t("imports.read_failed")))
      reader.readAsArrayBuffer(next)
    })
  }

  async function run(dryRun: boolean) {
    if (!file) return
    setBusy(dryRun ? "check" : "import")
    try {
      const outcome = await runImport(info.kind, file, dryRun, ignoreDuplicates)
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

  async function template() {
    setBusy("template")
    try {
      await downloadTemplate(info.templatePath)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    } finally {
      setBusy(null)
    }
  }

  const ready = result && !result.saved && result.errorRows === 0
  const showReference = result?.rows.some((r) => r.reference)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("imports.page_title", { what: info.title })}
        </h1>
        <p className="text-sm text-muted-foreground">
          {info.description} {t("imports.max_rows", { max: info.maxRows })}
        </p>
      </div>

      {result && (
        <Card ref={resultRef} className="scroll-mt-6">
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
                ? t("imports.saved_text")
                : result.errorRows > 0
                  ? t("imports.errors_text")
                  : t("imports.ready_text")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">{t("imports.line")}</TableHead>
                  <TableHead>{t("imports.row")}</TableHead>
                  {showReference && (
                    <TableHead>{t("imports.reference")}</TableHead>
                  )}
                  <TableHead>{t("imports.problems")}</TableHead>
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
                    {showReference && (
                      <TableCell className="tabular-nums">
                        {row.reference ?? "—"}
                      </TableCell>
                    )}
                    <TableCell className="whitespace-normal">
                      {row.errors.length === 0 ? (
                        <span className="text-muted-foreground">
                          {t("imports.row_ok")}
                        </span>
                      ) : (
                        <ul className="space-y-1">
                          {row.errors.map((error, i) => (
                            <li key={i} className="text-sm">
                              {error.columnLabel && (
                                <span className="mr-2 font-medium">
                                  {error.columnLabel}:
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
            {result.saved && after && (
              <div className="mt-4">
                <Button variant="outline" asChild>
                  <Link to={after}>{t("imports.view")}</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("imports.file_title")}</CardTitle>
            <CardDescription>{t("imports.file_text")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <Button
              variant="outline"
              disabled={busy === "template"}
              onClick={template}
            >
              <DownloadIcon />
              {t("imports.template")}
            </Button>
            <Field>
              <FieldLabel>{t("imports.file")}</FieldLabel>
              <FileUpload
                onUpload={read}
                accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                maxSize={MAX_BYTES}
                description={t("imports.file_hint")}
              />
            </Field>
            {employees && (
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="import-ignore">
                    {t("imports.ignore_duplicates")}
                  </FieldLabel>
                  <FieldDescription>
                    {t("imports.ignore_duplicates_text")}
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
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!file || busy !== null}
                onClick={() => run(true)}
              >
                {busy === "check" ? t("imports.checking") : t("imports.check")}
              </Button>
              <Button
                disabled={!ready || busy !== null}
                onClick={() => run(false)}
              >
                <FileUpIcon />
                {busy === "import"
                  ? t("imports.importing")
                  : t("imports.import", { count: result?.totalRows ?? 0 })}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("imports.all_or_nothing")}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("imports.columns_title")}</CardTitle>
            <CardDescription>{t("imports.columns_text")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("imports.column")}</TableHead>
                  <TableHead>{t("imports.required")}</TableHead>
                  <TableHead>{t("imports.what_to_enter")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {info.columns.map((column) => (
                  <TableRow key={column.key}>
                    <TableCell className="font-medium">
                      <span className="flex items-center gap-1.5">
                        {column.label}
                        {column.hasList && (
                          <ListIcon
                            className="size-3.5 text-muted-foreground"
                            aria-label={t("imports.has_list")}
                          />
                        )}
                      </span>
                    </TableCell>
                    <TableCell>
                      {column.required ? (
                        <Badge>{t("imports.yes")}</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">
                      {column.hint}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default ImportPage
