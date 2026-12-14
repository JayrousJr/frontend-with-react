import { Link, useLoaderData } from "react-router"
import { useTranslation } from "react-i18next"
import { DownloadIcon, FileUpIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { importPath } from "./utils"
import { downloadTemplate, type ImportKindInfo } from "@/services/imports"

const ImportsPage = () => {
  const { t } = useTranslation()
  const kinds = useLoaderData() as ImportKindInfo[]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("imports.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("imports.subtitle")}</p>
      </div>
      {kinds.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("imports.none")}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("imports.kind")}</TableHead>
              <TableHead>{t("imports.what")}</TableHead>
              <TableHead className="text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {kinds.map((k) => (
              <TableRow key={k.kind}>
                <TableCell className="font-medium">
                  <Link to={importPath(k.kind)} className="hover:underline">
                    {k.title}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-normal text-muted-foreground">
                  {k.description}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadTemplate(k.templatePath).catch((err) =>
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : t("general_error")
                          )
                        )
                      }
                    >
                      <DownloadIcon />
                      {t("imports.template")}
                    </Button>
                    <Button size="sm" asChild>
                      <Link to={importPath(k.kind)}>
                        <FileUpIcon />
                        {t("imports.open")}
                      </Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  )
}

export default ImportsPage
