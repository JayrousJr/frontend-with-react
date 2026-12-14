import type { LoaderFunctionArgs } from "react-router"
import { redirect } from "react-router"
import {
  EXIT_STATUSES,
  fetchExit,
  fetchExitCertificate,
  fetchExitDefaults,
  fetchExits,
  type Exit,
  type ExitCertificate,
  type ExitDefaults,
  type ExitFilter,
  type ExitStatus,
  type ExitSummary,
} from "@/services/exits"
import {
  SEPARATION_REASONS,
  fetchEmployee,
  type SeparationReason,
} from "@/services/employees"
import type { Paginated } from "@/services/organisation"
import { fetchExitSettlement, type Settlement } from "@/services/settlements"
import { ROUTES } from "@/routes/routeConstants"
import { exitPath } from "./utils"

function oneOf<T extends string>(
  values: readonly T[],
  raw: string | null
): T | undefined {
  return values.includes(raw as T) ? (raw as T) : undefined
}

/** In progress, waiting for my approval, or every exit. */
export const EXIT_VIEWS = ["open", "awaiting", "all"] as const
export type ExitView = (typeof EXIT_VIEWS)[number]

export type ExitsData = {
  view: ExitView
  exits: Paginated<ExitSummary>
}

export async function exitsLoader({
  request,
}: LoaderFunctionArgs): Promise<ExitsData> {
  const params = new URL(request.url).searchParams
  const view = oneOf(EXIT_VIEWS, params.get("view")) ?? "open"
  const filter: ExitFilter = {
    search: params.get("q") || undefined,
    status: oneOf<ExitStatus>(EXIT_STATUSES, params.get("status")),
    reason: oneOf<SeparationReason>(SEPARATION_REASONS, params.get("reason")),
  }
  if (view === "open") filter.open = true
  if (view === "awaiting") filter.awaitingMe = true
  const exits = await fetchExits(filter, {
    page: Number(params.get("page") ?? "1") || 1,
    limit: Number(params.get("limit") ?? "20") || 20,
  })
  return { view, exits }
}

export type ExitData = { exit: Exit; settlement: Settlement | null }

/** The exit, with its final pay for those who may read pay. */
export async function exitLoader({
  params,
}: LoaderFunctionArgs): Promise<ExitData> {
  const [exit, settlement] = await Promise.all([
    fetchExit(params.uniqueId!),
    fetchExitSettlement(params.uniqueId!).catch(() => null),
  ])
  return { exit, settlement }
}

export async function certificateLoader({
  params,
}: LoaderFunctionArgs): Promise<ExitCertificate> {
  return fetchExitCertificate(params.uniqueId!)
}

export type ExitFormData = {
  employee: { uniqueId: string; fullName: string; employeeNumber: string }
  defaults: ExitDefaults
  /** The draft being edited */
  exit: Exit | null
  /** From the link that opened the form, e.g. the retirement list */
  prefill: { reason: SeparationReason | null; date: string | null }
}

/**
 * A new exit takes ?employee= (and optionally ?reason= and ?date=); editing
 * takes the draft from the path. An employee whose exit is already under way
 * is sent to it.
 */
export async function exitFormLoader({
  params,
  request,
}: LoaderFunctionArgs): Promise<ExitFormData> {
  const search = new URL(request.url).searchParams
  const exit = params.uniqueId ? await fetchExit(params.uniqueId) : null
  if (exit && exit.status !== "DRAFT") throw redirect(exitPath(exit.uniqueId))
  const employeeId = exit?.employee.uniqueId ?? search.get("employee")
  if (!employeeId) throw redirect(ROUTES.EXITS)
  const [record, defaults] = await Promise.all([
    fetchEmployee(employeeId),
    fetchExitDefaults(employeeId),
  ])
  if (!exit && defaults.openExitUniqueId) {
    throw redirect(exitPath(defaults.openExitUniqueId))
  }
  return {
    employee: {
      uniqueId: record.employee.uniqueId,
      fullName: record.employee.fullName,
      employeeNumber: record.employee.employeeNumber,
    },
    defaults,
    exit,
    prefill: {
      reason:
        oneOf<SeparationReason>(SEPARATION_REASONS, search.get("reason")) ??
        null,
      date: search.get("date"),
    },
  }
}
