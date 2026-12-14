import { Link, useLoaderData, useParams } from "react-router"
import { useTranslation } from "react-i18next"
import { ArrowLeftIcon } from "lucide-react"

import { DocumentHeader } from "@/components/document-header"
import { PdfButtons } from "@/components/pdf-buttons"
import { Button } from "@/components/ui/button"
import { formatCalendarDate } from "@/lib/format"
import { certificatePdfPath } from "@/services/documents"
import type { ExitCertificate } from "@/services/exits"
import { exitPath } from "./utils"

/**
 * The certificate of service (ELRA s.44(2)). Printing and downloading use
 * the PDF the server makes.
 */
const ExitCertificatePage = () => {
  const { t } = useTranslation()
  const c = useLoaderData() as ExitCertificate
  const { uniqueId } = useParams()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 print:hidden">
        <Button variant="ghost" size="sm" className="-ml-2" asChild>
          <Link to={exitPath(uniqueId!)}>
            <ArrowLeftIcon />
            {t("exits.certificate.back")}
          </Link>
        </Button>
        <PdfButtons path={certificatePdfPath(uniqueId!)} />
      </div>

      <article className="mx-auto max-w-[210mm] space-y-8 rounded-lg border bg-background p-12 text-[15px] leading-relaxed shadow-sm print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <DocumentHeader name={c.employerName} address={c.employerAddress} />

        <h1 className="text-center text-lg font-semibold tracking-widest uppercase">
          {t("exits.certificate.heading")}
        </h1>

        <p>
          {t("exits.certificate.body", {
            name: c.employee.fullName,
            number: c.employee.employeeNumber,
            employer: c.employerName,
            from: formatCalendarDate(c.hireDate),
            to: formatCalendarDate(c.lastWorkingDay),
          })}
        </p>

        {c.positions.length > 0 && (
          <div className="space-y-2">
            <p>{t("exits.certificate.positions")}</p>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="py-2 pr-4 font-medium">
                    {t("exits.certificate.position")}
                  </th>
                  <th className="py-2 pr-4 font-medium">
                    {t("exits.certificate.unit")}
                  </th>
                  <th className="py-2 pr-4 font-medium">
                    {t("exits.certificate.from")}
                  </th>
                  <th className="py-2 font-medium">
                    {t("exits.certificate.to")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.positions.map((p, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="py-2 pr-4">{p.title}</td>
                    <td className="py-2 pr-4">{p.orgUnit}</td>
                    <td className="py-2 pr-4 tabular-nums">
                      {formatCalendarDate(p.from)}
                    </td>
                    <td className="py-2 tabular-nums">
                      {formatCalendarDate(p.to ?? c.lastWorkingDay)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {c.reason && (
          <p>
            {t("exits.certificate.reason", {
              reason: t(`employees.values.${c.reason}`),
            })}
          </p>
        )}

        <footer className="grid grid-cols-2 gap-12 pt-16 text-sm">
          <div>
            <div className="border-t pt-2">
              {t("exits.certificate.signature")}
            </div>
          </div>
          <div>
            <div className="border-t pt-2">
              {t("exits.certificate.issued", {
                date: formatCalendarDate(c.issuedOn),
              })}
            </div>
          </div>
        </footer>
      </article>
    </div>
  )
}

export default ExitCertificatePage
