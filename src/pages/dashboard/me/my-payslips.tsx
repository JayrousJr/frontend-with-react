import { useLoaderData, useNavigation, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import type { ColumnDef } from "@tanstack/react-table"
import { DownloadIcon, ExternalLinkIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { formatCalendarDate } from "@/lib/format"
import { getPdf, payslipPdfPath } from "@/services/documents"
import type { MyPayslip } from "@/services/me"
import { monthLabel } from "../home/format"
import { amount } from "../payroll/utils"
import type { MyPayslipsData } from "./loader"

const MyPayslipsPage = () => {
  const { t, i18n } = useTranslation()
  const { payslips } = useLoaderData() as MyPayslipsData
  const navigation = useNavigation()
  const [, setSearchParams] = useSearchParams()

  function setParams(patch: Record<string, string>) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })
  }

  async function pdf(uniqueId: string, mode: "open" | "download") {
    try {
      await getPdf(payslipPdfPath(uniqueId), mode)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }

  const num = "text-right tabular-nums"
  const columns: ColumnDef<MyPayslip>[] = [
    {
      id: "period",
      header: t("me.payslips.month"),
      cell: ({ row }) => (
        <div>
          <div className="font-medium capitalize">
            {monthLabel(row.original.period, i18n.language)}
          </div>
          <div className="font-mono text-xs text-muted-foreground">
            {row.original.runNumber}
          </div>
        </div>
      ),
    },
    {
      id: "paid",
      header: t("me.payslips.paid_on"),
      cell: ({ row }) =>
        row.original.paidOn ? (
          <span className="tabular-nums">
            {formatCalendarDate(row.original.paidOn)}
          </span>
        ) : (
          <span className="text-muted-foreground">
            {t("me.payslips.not_paid")}
          </span>
        ),
    },
    {
      id: "gross",
      header: () => <div className={num}>{t("me.payslips.gross")}</div>,
      cell: ({ row }) => (
        <div className={num}>{amount(row.original.gross)}</div>
      ),
    },
    {
      id: "deductions",
      header: () => <div className={num}>{t("me.payslips.deductions")}</div>,
      cell: ({ row }) => (
        <div className={num}>{amount(row.original.totalDeductions)}</div>
      ),
    },
    {
      id: "net",
      header: () => <div className={num}>{t("me.payslips.net")}</div>,
      cell: ({ row }) => (
        <div className={`${num} font-medium`}>
          {row.original.currency} {amount(row.original.net)}
        </div>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void pdf(row.original.uniqueId, "open")}
          >
            <ExternalLinkIcon />
            {t("me.open")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void pdf(row.original.uniqueId, "download")}
          >
            <DownloadIcon />
            {t("me.download")}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("me.payslips.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("me.payslips.subtitle")}
        </p>
      </div>
      <DataTable
        columns={columns}
        data={payslips.data}
        total={payslips.total}
        page={payslips.page}
        pageSize={payslips.limit}
        isLoading={navigation.state === "loading"}
        onPageChange={(page) => setParams({ page: String(page) })}
        onPageSizeChange={(size) => setParams({ limit: String(size) })}
      />
    </div>
  )
}

export default MyPayslipsPage
