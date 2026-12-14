import type { LoaderFunctionArgs } from "react-router"
import type { Paginated } from "@/services/organisation"
import {
  COMPONENT_KINDS,
  PERIOD_PATTERN,
  currentPeriod,
  fetchPayComponent,
  fetchPayComponents,
  fetchPayRegister,
  type PayComponent,
  type PayComponentDetail,
  type PayComponentKind,
  type PayRegister,
} from "@/services/payroll"
import {
  PAY_RUN_STATUSES,
  fetchPayRun,
  fetchPayRuns,
  fetchPayslip,
  type PayRun,
  type PayRunDetail,
  type PayRunStatus,
  type PayslipDetail,
} from "@/services/payruns"

export type PayComponentsData = { components: Paginated<PayComponent> }

export async function payComponentsLoader({
  request,
}: LoaderFunctionArgs): Promise<PayComponentsData> {
  const params = new URL(request.url).searchParams
  const kind = params.get("kind") as PayComponentKind | null
  const statutory = params.get("statutory")
  const active = params.get("active")
  const components = await fetchPayComponents(
    {
      search: params.get("q") || undefined,
      kind: kind && COMPONENT_KINDS.includes(kind) ? kind : undefined,
      isStatutory:
        statutory === "yes" ? true : statutory === "no" ? false : undefined,
      isActive: active === "yes" ? true : active === "no" ? false : undefined,
    },
    {
      page: Number(params.get("page") ?? "1") || 1,
      limit: Number(params.get("limit") ?? "20") || 20,
    }
  )
  return { components }
}

export function payComponentLoader({
  params,
}: LoaderFunctionArgs): Promise<PayComponentDetail> {
  return fetchPayComponent(params.uniqueId!)
}

export async function payRegisterLoader({
  request,
}: LoaderFunctionArgs): Promise<PayRegister> {
  const raw = new URL(request.url).searchParams.get("period") ?? ""
  return fetchPayRegister(PERIOD_PATTERN.test(raw) ? raw : currentPeriod())
}

export type PayRunsData = { runs: Paginated<PayRun> }

export async function payRunsLoader({
  request,
}: LoaderFunctionArgs): Promise<PayRunsData> {
  const params = new URL(request.url).searchParams
  const status = params.get("status") as PayRunStatus | null
  const year = Number(params.get("year"))
  const runs = await fetchPayRuns(
    {
      status: status && PAY_RUN_STATUSES.includes(status) ? status : undefined,
      year: year > 1900 && year < 3000 ? year : undefined,
    },
    {
      page: Number(params.get("page") ?? "1") || 1,
      limit: Number(params.get("limit") ?? "20") || 20,
    }
  )
  return { runs }
}

export function payRunLoader({
  params,
}: LoaderFunctionArgs): Promise<PayRunDetail> {
  return fetchPayRun(params.uniqueId!)
}

export function payslipLoader({
  params,
}: LoaderFunctionArgs): Promise<PayslipDetail> {
  return fetchPayslip(params.uniqueId!)
}
