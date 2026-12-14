import { useState } from "react"
import { Link, useLoaderData, useNavigate, useRevalidator } from "react-router"
import { useTranslation } from "react-i18next"
import {
  ArrowLeftIcon,
  HistoryIcon,
  PencilIcon,
  PlusIcon,
  SendIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/form/form-kit"
import { DetailTable } from "@/components/detail-table"
import { HistorySheet, type AuditLog } from "@/components/history-sheet"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAuth } from "@/context/auth-context"
import { formatCalendarDate } from "@/lib/format"
import { PERMISSIONS, hasPermission } from "@/lib/permissions"
import { ROUTES } from "@/routes/routeConstants"
import { fetchAuditLogs } from "@/services/organisation"
import {
  deletePayComponent,
  deletePayRate,
  publishPayRate,
  type PayComponentDetail,
  type PayRate,
} from "@/services/payroll"
import { ActiveBadge } from "../organisation/reference-tabs"
import { PayComponentDialog, RateDialog } from "./dialogs"
import { KindBadge, RateStatusBadge } from "./shared"
import { amount, percent, useAppliesTo, useRateSummary } from "./utils"

type DialogState =
  | { kind: "component" }
  | { kind: "rate"; rate?: PayRate }
  | { kind: "delete-rate"; rate: PayRate }
  | { kind: "publish"; rate: PayRate }
  | { kind: "delete" }
  | { kind: "history"; title: string; logs: AuditLog[] }

const PayComponentDetailsPage = () => {
  const { t } = useTranslation()
  const component = useLoaderData() as PayComponentDetail
  const revalidator = useRevalidator()
  const navigate = useNavigate()
  const { user } = useAuth()
  const canManage = hasPermission(user, PERMISSIONS.PAYROLL.MANAGE)
  const canApprove = hasPermission(user, PERMISSIONS.PAYROLL.APPROVE)
  const canAudit = hasPermission(user, PERMISSIONS.AUDIT.READ)
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const close = () => setDialog(null)
  const refresh = () => revalidator.revalidate()
  const appliesTo = useAppliesTo()
  const rateSummary = useRateSummary()
  const draft = component.rates.find((r) => r.status === "DRAFT")
  const earning = component.kind === "EARNING" || component.kind === "BENEFIT"
  const yesNo = (v: boolean) =>
    v ? t("organisation.yes") : t("organisation.no")

  async function showHistory(entity: string, uniqueId: string, title: string) {
    try {
      const logs = await fetchAuditLogs(entity, uniqueId)
      setDialog({ kind: "history", title, logs })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("general_error"))
    }
  }

  const figures = (rate: PayRate) => {
    if (rate.method === "BANDS")
      return (
        <div className="space-y-0.5 text-xs tabular-nums">
          {rate.bands.map((b, i) => (
            <div key={i}>
              {amount(b.lowerBound)}
              {" – "}
              {rate.bands[i + 1]
                ? amount(rate.bands[i + 1].lowerBound)
                : t("payroll.rates.band_above")}
              {": "}
              {percent(b.rate)}
            </div>
          ))}
        </div>
      )
    const employee =
      rate.method === "PERCENTAGE"
        ? rate.employeeRate && percent(rate.employeeRate)
        : rate.employeeAmount && amount(rate.employeeAmount)
    const employer =
      rate.method === "PERCENTAGE"
        ? rate.employerRate && percent(rate.employerRate)
        : rate.employerAmount && amount(rate.employerAmount)
    return (
      <div className="text-sm whitespace-nowrap tabular-nums">
        {employee && (
          <div>{t("payroll.rates.employee_part", { value: employee })}</div>
        )}
        {employer && (
          <div>{t("payroll.rates.employer_part", { value: employer })}</div>
        )}
      </div>
    )
  }

  const limits = (rate: PayRate) =>
    [
      rate.minimumAmount &&
        t("payroll.rates.min_short", { value: amount(rate.minimumAmount) }),
      rate.maximumAmount &&
        t("payroll.rates.max_short", { value: amount(rate.maximumAmount) }),
      rate.minHeadcount != null &&
        t("payroll.rates.min_headcount_short", { count: rate.minHeadcount }),
    ]
      .filter(Boolean)
      .join(" · ") || "—"

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Button variant="ghost" size="sm" asChild className="mb-1 -ml-2">
            <Link to={ROUTES.PAY_COMPONENTS}>
              <ArrowLeftIcon />
              {t("payroll.components.title")}
            </Link>
          </Button>
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight">
            {component.name}
            <KindBadge kind={component.kind} />
            {component.isStatutory && (
              <Badge variant="outline">{t("payroll.statutory")}</Badge>
            )}
            <ActiveBadge active={component.isActive} />
          </h1>
          <p className="text-sm text-muted-foreground">
            {component.code}
            {component.authority && ` · ${component.authority}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canAudit && (
            <Button
              variant="outline"
              onClick={() =>
                showHistory("PayComponent", component.uniqueId, component.name)
              }
            >
              <HistoryIcon />
              {t("organisation.history.title")}
            </Button>
          )}
          {canManage && (
            <>
              <Button
                variant="outline"
                onClick={() => setDialog({ kind: "component" })}
              >
                <PencilIcon />
                {t("payroll.components.edit")}
              </Button>
              <Button
                variant="outline"
                className="text-destructive"
                onClick={() => setDialog({ kind: "delete" })}
              >
                <Trash2Icon />
                {t("rbac.delete")}
              </Button>
              {component.isStatutory && !draft && (
                <Button onClick={() => setDialog({ kind: "rate" })}>
                  <PlusIcon />
                  {t("payroll.rates.add")}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {component.isStatutory ? (
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>{t("payroll.rates.title")}</CardTitle>
              <CardDescription>{t("payroll.rates.text")}</CardDescription>
            </CardHeader>
            <CardContent>
              {component.rates.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {t("payroll.rates.empty")}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">
                          {t("payroll.rates.version")}
                        </TableHead>
                        <TableHead>{t("payroll.rates.period")}</TableHead>
                        <TableHead>{t("payroll.fields.method")}</TableHead>
                        <TableHead>{t("payroll.rates.figures")}</TableHead>
                        <TableHead>{t("payroll.rates.limits")}</TableHead>
                        <TableHead>
                          {t("payroll.fields.sourceReference")}
                        </TableHead>
                        <TableHead>{t("rbac.status")}</TableHead>
                        <TableHead className="text-right">
                          {t("rbac.actions")}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {component.rates.map((rate) => (
                        <TableRow key={rate.uniqueId}>
                          <TableCell className="tabular-nums">
                            v{rate.version}
                          </TableCell>
                          <TableCell className="text-sm whitespace-nowrap tabular-nums">
                            {formatCalendarDate(rate.effectiveFrom)}
                            {" – "}
                            {rate.effectiveTo
                              ? formatCalendarDate(rate.effectiveTo)
                              : t("payroll.rates.open_ended")}
                          </TableCell>
                          <TableCell className="text-sm">
                            {t(`payroll.methods.${rate.method}`)}
                            <div className="text-xs text-muted-foreground">
                              {t(`payroll.bases_of.${rate.base}`)}
                            </div>
                          </TableCell>
                          <TableCell>{figures(rate)}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {limits(rate)}
                          </TableCell>
                          <TableCell className="max-w-56 text-xs whitespace-normal">
                            {rate.sourceReference ?? (
                              <span className="text-amber-600">
                                {t("payroll.rates.no_source")}
                              </span>
                            )}
                            {rate.note && (
                              <div className="mt-1 text-muted-foreground">
                                {rate.note}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <RateStatusBadge rate={rate} />
                            <div className="mt-1 text-xs whitespace-nowrap text-muted-foreground">
                              {rate.status === "PUBLISHED"
                                ? t("payroll.rates.published_by", {
                                    name: rate.publishedBy ?? "—",
                                  })
                                : t("payroll.rates.drafted_by", {
                                    name: rate.createdBy ?? "—",
                                  })}
                            </div>
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {canAudit && (
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t("organisation.history.title")}
                                onClick={() =>
                                  showHistory(
                                    "PayRate",
                                    rate.uniqueId,
                                    `${component.name} v${rate.version}`
                                  )
                                }
                              >
                                <HistoryIcon className="size-4" />
                              </Button>
                            )}
                            {rate.status === "DRAFT" && canManage && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={t("payroll.rates.edit")}
                                  onClick={() =>
                                    setDialog({ kind: "rate", rate })
                                  }
                                >
                                  <PencilIcon className="size-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-destructive"
                                  aria-label={t("rbac.delete")}
                                  onClick={() =>
                                    setDialog({ kind: "delete-rate", rate })
                                  }
                                >
                                  <Trash2Icon className="size-4" />
                                </Button>
                              </>
                            )}
                            {rate.status === "DRAFT" && canApprove && (
                              <Button
                                size="sm"
                                className="ml-1"
                                onClick={() =>
                                  setDialog({ kind: "publish", rate })
                                }
                              >
                                <SendIcon />
                                {t("payroll.rates.publish")}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>{t("payroll.components.how_paid")}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {t(
                earning
                  ? "payroll.components.how_paid_earning"
                  : "payroll.components.how_paid_deduction"
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t("payroll.components.details")}</CardTitle>
          </CardHeader>
          <CardContent>
            <DetailTable
              rows={[
                { label: t("organisation.fields.code"), value: component.code },
                {
                  label: t("payroll.fields.kind"),
                  value: t(`payroll.kinds.${component.kind}`),
                },
                ...(component.isStatutory
                  ? [
                      {
                        label: t("payroll.fields.eligibility"),
                        value: appliesTo(component),
                      },
                      {
                        label: t("payroll.fields.rate_today"),
                        value: rateSummary(component.rateOn),
                      },
                    ]
                  : []),
                ...(earning
                  ? [
                      {
                        label: t("payroll.fields.taxable"),
                        value: yesNo(component.taxable),
                      },
                      {
                        label: t("payroll.fields.pensionable"),
                        value: yesNo(component.pensionable),
                      },
                      {
                        label: t("payroll.fields.wcfApplicable"),
                        value: yesNo(component.wcfApplicable),
                      },
                      {
                        label: t("payroll.fields.sdlApplicable"),
                        value: yesNo(component.sdlApplicable),
                      },
                    ]
                  : []),
                ...(component.kind === "DEDUCTION" && component.isStatutory
                  ? [
                      {
                        label: t("payroll.fields.taxDeductible"),
                        value: yesNo(component.taxDeductible),
                      },
                    ]
                  : []),
                {
                  label: t("payroll.fields.calcOrder"),
                  value: String(component.calcOrder),
                },
                {
                  label: t("payroll.fields.authority"),
                  value: component.authority,
                },
                {
                  label: t("payroll.fields.employees"),
                  value: String(component.itemCount + component.allowanceCount),
                },
                {
                  label: t("organisation.fields.description"),
                  value: component.description,
                },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      {dialog?.kind === "component" && (
        <PayComponentDialog
          component={component}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "rate" && (
        <RateDialog
          component={component}
          rate={dialog.rate}
          onClose={close}
          onSaved={refresh}
        />
      )}
      {dialog?.kind === "delete-rate" && (
        <ConfirmDialog
          title={t("payroll.rates.delete_title", {
            version: dialog.rate.version,
          })}
          description={t("payroll.rates.delete_text")}
          onClose={close}
          onConfirm={async () => {
            const message = await deletePayRate(dialog.rate.uniqueId)
            refresh()
            return message
          }}
        />
      )}
      {dialog?.kind === "publish" && (
        <ConfirmDialog
          title={t("payroll.rates.publish_title", {
            name: component.name,
            version: dialog.rate.version,
          })}
          description={t("payroll.rates.publish_text", {
            date: formatCalendarDate(dialog.rate.effectiveFrom),
          })}
          confirmLabel={t("payroll.rates.publish")}
          destructive={false}
          onClose={close}
          onConfirm={async () => {
            const message = await publishPayRate(dialog.rate.uniqueId)
            refresh()
            return message
          }}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          title={t("payroll.components.delete_title", {
            name: component.name,
          })}
          description={t("payroll.components.delete_text")}
          onClose={close}
          onConfirm={async () => {
            const message = await deletePayComponent(component.uniqueId)
            navigate(ROUTES.PAY_COMPONENTS)
            return message
          }}
        />
      )}
      {dialog?.kind === "history" && (
        <HistorySheet title={dialog.title} logs={dialog.logs} onClose={close} />
      )}
    </div>
  )
}

export default PayComponentDetailsPage
