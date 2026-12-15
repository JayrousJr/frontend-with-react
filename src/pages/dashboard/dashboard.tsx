import { useEffect, useState, type ReactNode } from "react"
import { Link, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import { ArrowUpRightIcon, RefreshCwIcon } from "lucide-react"

import { MonthPicker } from "@/components/form/month-picker"
import { Button } from "@/components/ui/button"
import { ComboboxSelect } from "@/components/ui/combobox-select"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/context/auth-context"
import { navMain } from "@/lib/exports"
import { formatDate, formatTime } from "@/lib/format"
import { hasEveryPermission } from "@/lib/permissions"
import { ROUTES } from "@/routes/routeConstants"
import { fetchDashboard, type Dashboard } from "@/services/dashboard"

import { ActionsSection } from "./home/actions"
import { ComplianceSection } from "./home/compliance"
import { EstablishmentSection } from "./home/establishment"
import { LeaveSection } from "./home/leave"
import { LifecycleSection } from "./home/lifecycle"
import { monthLabel } from "./home/format"
import { PayrollSection } from "./home/payroll"
import { TurnoverSection } from "./home/turnover"
import { AttendanceSection } from "./home/attendance"
import { WorkforceSection } from "./home/workforce"

type SectionKey =
  | "workforce"
  | "establishment"
  | "leave"
  | "lifecycle"
  | "payroll"
  | "compliance"
  | "turnover"
  | "attendance"

type View = "director" | "hr" | "payroll" | "manager" | "executive" | "audit"

/**
 * Each view puts the sections a role works with first. "Needs attention"
 * always leads; sections the user may not see are skipped.
 */
const VIEWS: Record<View, SectionKey[]> = {
  director: [
    "workforce",
    "attendance",
    "establishment",
    "payroll",
    "turnover",
    "compliance",
    "leave",
    "lifecycle",
  ],
  hr: [
    "lifecycle",
    "leave",
    "attendance",
    "workforce",
    "establishment",
    "compliance",
    "turnover",
    "payroll",
  ],
  payroll: [
    "payroll",
    "attendance",
    "compliance",
    "workforce",
    "lifecycle",
    "leave",
    "establishment",
    "turnover",
  ],
  manager: [
    "leave",
    "attendance",
    "workforce",
    "lifecycle",
    "establishment",
    "turnover",
    "payroll",
    "compliance",
  ],
  executive: [
    "payroll",
    "establishment",
    "workforce",
    "turnover",
    "attendance",
    "compliance",
    "leave",
    "lifecycle",
  ],
  audit: [
    "payroll",
    "compliance",
    "attendance",
    "workforce",
    "turnover",
    "establishment",
    "lifecycle",
    "leave",
  ],
}

const VIEW_FOR_ROLE: Record<string, View> = {
  ADMIN: "director",
  HR_DIRECTOR: "director",
  HR_OFFICER: "hr",
  PAYROLL_OFFICER: "payroll",
  DEPARTMENT_MANAGER: "manager",
  CHIEF_EXECUTIVE: "executive",
  INTERNAL_AUDITOR: "audit",
}

const EMPLOYMENT_TYPES = [
  "PERMANENT",
  "FIXED_TERM",
  "SPECIFIC_TASK",
  "PART_TIME",
  "SEASONAL",
  "CASUAL",
  "INTERNSHIP",
]

const VIEW_KEY = "dashboard.view"
const ALL = "__all"

type Loaded = { key: string; data?: Dashboard; error?: string }

function Loading() {
  return (
    <div className="space-y-8" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3 border-t pt-5">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-96 max-w-full" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((j) => (
              <Skeleton key={j} className="h-16" />
            ))}
          </div>
          <Skeleton className="h-40 w-full" />
        </div>
      ))}
    </div>
  )
}

/** Shown to someone with no HR sections: the pages they can open. */
function Shortcuts() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const shortcuts = navMain
    .filter((section) => !section.requiresEmployee || user?.employeeUniqueId)
    .flatMap((section) =>
      (section.items ?? [])
        .filter(
          (item) =>
            item.url !== ROUTES.DASHBOARD &&
            hasEveryPermission(user, [
              ...(section.requiredPermissions ?? []),
              ...(item.requiredPermissions ?? []),
            ])
        )
        .map((item) => ({ ...item, section: section.title() }))
    )
  if (shortcuts.length === 0) return null
  return (
    <section className="border-t pt-5">
      <h2 className="mb-3 text-base font-semibold">
        {t("dashboardHome.shortcuts")}
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {shortcuts.map((item) => (
          <li key={item.id}>
            <Link
              to={item.url}
              className="group flex items-center justify-between rounded-sm border px-4 py-3 hover:border-foreground/25"
            >
              <span>
                <span className="block text-xs text-muted-foreground">
                  {item.section}
                </span>
                <span className="font-medium">{item.title()}</span>
              </span>
              <ArrowUpRightIcon className="size-4 text-muted-foreground group-hover:text-primary" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

const DashboardPage = () => {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [nonce, setNonce] = useState(0)
  const [view, setView] = useState<View>(() => {
    const saved = localStorage.getItem(VIEW_KEY) as View | null
    return saved && saved in VIEWS
      ? saved
      : (VIEW_FOR_ROLE[user?.role ?? ""] ?? "hr")
  })

  const filter = {
    period: params.get("period"),
    orgUnitUniqueId: params.get("unit"),
    workLocationUniqueId: params.get("location"),
    employmentType: params.get("type"),
  }
  const key = JSON.stringify({ filter, nonce })
  const [loaded, setLoaded] = useState<Loaded>({ key: "" })

  useEffect(() => {
    let live = true
    fetchDashboard(JSON.parse(key).filter)
      .then((data) => live && setLoaded({ key, data }))
      .catch(
        (err) =>
          live &&
          setLoaded({
            key,
            error: err instanceof Error ? err.message : t("general_error"),
          })
      )
    return () => {
      live = false
    }
  }, [key, t])

  const loading = loaded.key !== key
  // Keep the last figures on screen while new ones load.
  const data = loaded.data
  const filtered = Boolean(
    filter.orgUnitUniqueId ||
    filter.workLocationUniqueId ||
    filter.employmentType
  )

  function setParam(name: string, value: string | null) {
    const next = new URLSearchParams(params)
    if (value && value !== ALL) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true })
  }

  function chooseView(next: string) {
    setView(next as View)
    localStorage.setItem(VIEW_KEY, next)
  }

  const blocks: Record<SectionKey, ReactNode> = data
    ? {
        workforce: data.workforce && (
          <WorkforceSection
            data={data.workforce}
            previousPeriod={data.previousPeriod}
          />
        ),
        establishment: data.establishment && (
          <EstablishmentSection data={data.establishment} />
        ),
        leave: data.leave && (
          <LeaveSection
            data={data.leave}
            start={data.periodStart}
            end={data.periodEnd}
            asOf={data.asOf}
          />
        ),
        lifecycle: data.lifecycle && <LifecycleSection data={data.lifecycle} />,
        payroll: data.payroll && (
          <PayrollSection
            data={data.payroll}
            period={data.period}
            previousPeriod={data.previousPeriod}
          />
        ),
        compliance: data.compliance && (
          <ComplianceSection data={data.compliance} />
        ),
        turnover: data.turnover && <TurnoverSection data={data.turnover} />,
        attendance: data.attendance && (
          <AttendanceSection data={data.attendance} period={data.period} />
        ),
      }
    : ({} as Record<SectionKey, ReactNode>)
  const order = VIEWS[view].filter((k) => blocks[k])

  return (
    <div className="flex flex-col gap-6 p-2 md:p-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">
            {t("dashboardHome.greeting", { name: user?.firstName ?? "" })}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data
              ? t("dash.as_of", {
                  period: monthLabel(data.period, i18n.language),
                  date: formatDate(data.asOf),
                  time: formatTime(data.generatedAt),
                })
              : t("dash.loading")}
          </p>
        </div>
        <div
          className={
            data && order.length === 0 ? "hidden" : "flex items-center gap-2"
          }
        >
          <span className="text-sm text-muted-foreground">
            {t("dash.view_label")}
          </span>
          <ComboboxSelect
            size="sm"
            className="w-48"
            searchable={false}
            options={(Object.keys(VIEWS) as View[]).map((v) => ({
              value: v,
              label: t(`dash.views.${v}`),
            }))}
            value={view}
            onValueChange={chooseView}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => setNonce((n) => n + 1)}
            disabled={loading}
            aria-label={t("dash.refresh")}
          >
            <RefreshCwIcon className={loading ? "animate-spin" : undefined} />
            {t("dash.refresh")}
          </Button>
        </div>
      </header>

      {data && (data.workforce || data.payroll || data.leave) && (
        <div className="flex flex-wrap items-center gap-2 border-y py-2">
          <div className="w-40">
            <MonthPicker
              className="w-full"
              value={data.period}
              onChange={(v) => setParam("period", v)}
            />
          </div>
          {data.units.length > 0 && (
            <ComboboxSelect
              size="sm"
              className="w-56"
              options={[
                { value: ALL, label: t("dash.filters.all_units") },
                ...data.units.map((u) => ({
                  value: u.uniqueId,
                  label: u.name,
                })),
              ]}
              value={filter.orgUnitUniqueId ?? ALL}
              onValueChange={(v) => setParam("unit", v)}
            />
          )}
          {data.locations.length > 0 && (
            <ComboboxSelect
              size="sm"
              className="w-48"
              options={[
                { value: ALL, label: t("dash.filters.all_locations") },
                ...data.locations.map((l) => ({
                  value: l.uniqueId,
                  label: l.name,
                })),
              ]}
              value={filter.workLocationUniqueId ?? ALL}
              onValueChange={(v) => setParam("location", v)}
            />
          )}
          <ComboboxSelect
            size="sm"
            className="w-48"
            searchable={false}
            options={[
              { value: ALL, label: t("dash.filters.all_types") },
              ...EMPLOYMENT_TYPES.map((v) => ({
                value: v,
                label: t(`employees.values.${v}`),
              })),
            ]}
            value={filter.employmentType ?? ALL}
            onValueChange={(v) => setParam("type", v)}
          />
          {(filtered || filter.period) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setParams({}, { replace: true })}
            >
              {t("dash.filters.clear")}
            </Button>
          )}
          {filtered && (
            <span className="text-xs text-muted-foreground">
              {t("dash.filters.note")}
            </span>
          )}
        </div>
      )}

      {loaded.error && !loading ? (
        <div
          role="alert"
          className="border-y border-destructive/30 py-6 text-center"
        >
          <p className="font-medium">{t("dash.error")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{loaded.error}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => setNonce((n) => n + 1)}
          >
            {t("dash.try_again")}
          </Button>
        </div>
      ) : !data ? (
        <Loading />
      ) : (
        <div
          className={
            loading ? "space-y-10 opacity-60 transition-opacity" : "space-y-10"
          }
        >
          {order.length > 0 && (
            <nav
              aria-label={t("dash.jump")}
              className="-mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm"
            >
              {["actions", ...order].map((k) => (
                <a
                  key={k}
                  href={`#${k}`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {t(`dash.${k}.title`)}
                </a>
              ))}
            </nav>
          )}
          <ActionsSection items={data.actions} />
          {order.map((k) => (
            <div key={k}>{blocks[k]}</div>
          ))}
          {order.length === 0 && <Shortcuts />}
        </div>
      )}
    </div>
  )
}

export default DashboardPage
