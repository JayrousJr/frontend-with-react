import type { LoaderFunctionArgs } from "react-router"
import { redirect } from "react-router"
import {
  CONTRACT_STATUSES,
  fetchContract,
  fetchContractDefaults,
  fetchContracts,
  type ContractDefaults,
  type ContractDetail,
  type ContractFilter,
  type ContractFlags,
  type ContractStatus,
  type ContractSummary,
} from "@/services/contracts"
import {
  EMPLOYMENT_TYPES,
  fetchEmployee,
  fetchEmployeeOptions,
  type EmployeeOptions,
  type EmploymentType,
} from "@/services/employees"
import type { Paginated } from "@/services/organisation"
import { fetchPayComponentOptions, type PayComponent } from "@/services/payroll"
import { ROUTES } from "@/routes/routeConstants"
import {
  fetchSalaryGradeOptions,
  type SalaryGrade,
} from "@/services/salary-scales"

function oneOf<T extends string>(
  values: readonly T[],
  raw: string | null
): T | undefined {
  return values.includes(raw as T) ? (raw as T) : undefined
}

/** The list's views: everything, what waits for me, what ends soon. */
export const CONTRACT_VIEWS = ["all", "awaiting", "expiring"] as const
export type ContractView = (typeof CONTRACT_VIEWS)[number]

/** How far ahead the expiring view looks, in days. */
export const EXPIRING_WINDOW = 90

export type ContractsData = {
  view: ContractView
  contracts: Paginated<ContractSummary & ContractFlags>
}

/** view, q, status, type, history, page and limit come from the URL. */
export async function contractsLoader({
  request,
}: LoaderFunctionArgs): Promise<ContractsData> {
  const params = new URL(request.url).searchParams
  const view = oneOf(CONTRACT_VIEWS, params.get("view")) ?? "all"
  const filter: ContractFilter = {
    search: params.get("q") || undefined,
    status: oneOf<ContractStatus>(CONTRACT_STATUSES, params.get("status")),
    contractType: oneOf<EmploymentType>(EMPLOYMENT_TYPES, params.get("type")),
    includeHistory: params.get("history") === "1",
  }
  if (view === "awaiting") filter.awaitingMe = true
  if (view === "expiring") filter.expiringWithinDays = EXPIRING_WINDOW
  const contracts = await fetchContracts(filter, {
    page: Number(params.get("page") ?? "1") || 1,
    limit: Number(params.get("limit") ?? "20") || 20,
  })
  return { view, contracts }
}

export async function contractLoader({
  params,
}: LoaderFunctionArgs): Promise<ContractDetail> {
  return fetchContract(params.uniqueId!)
}

export type ContractFormData = {
  employee: { uniqueId: string; fullName: string; employeeNumber: string }
  defaults: ContractDefaults
  options: EmployeeOptions
  /** The draft being edited */
  contract: ContractDetail | null
  /** The contract a renewal copies its terms from */
  renewing: ContractDetail | null
  /** Grades the pay can come from; empty when grades are off */
  grades: SalaryGrade[]
  /** Earning and benefit components an allowance can name; empty without payroll access */
  payComponents: PayComponent[]
}

/**
 * A new contract takes ?employee= and, for a renewal, ?from= with the
 * contract to copy. Editing takes the draft's uniqueId from the path.
 */
export async function contractFormLoader({
  params,
  request,
}: LoaderFunctionArgs): Promise<ContractFormData> {
  const search = new URL(request.url).searchParams
  const contract = params.uniqueId ? await fetchContract(params.uniqueId) : null
  if (contract && contract.status !== "DRAFT") {
    throw redirect(
      ROUTES.CONTRACT_DETAILS.replace(":uniqueId", contract.uniqueId)
    )
  }
  const employeeId = contract?.employee.uniqueId ?? search.get("employee")
  if (!employeeId) throw redirect(ROUTES.CONTRACTS)
  const from = search.get("from")
  const [record, defaults, options, renewing, grades, payComponents] =
    await Promise.all([
      fetchEmployee(employeeId),
      fetchContractDefaults(employeeId),
      fetchEmployeeOptions(),
      !contract && from ? fetchContract(from) : null,
      fetchSalaryGradeOptions().catch(() => [] as SalaryGrade[]),
      fetchPayComponentOptions(["EARNING", "BENEFIT"]).catch(
        () => [] as PayComponent[]
      ),
    ])
  return {
    employee: {
      uniqueId: record.employee.uniqueId,
      fullName: record.employee.fullName,
      employeeNumber: record.employee.employeeNumber,
    },
    defaults,
    options,
    contract,
    renewing,
    grades: defaults.useGrades ? grades : [],
    payComponents,
  }
}
