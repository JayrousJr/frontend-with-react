import type { LoaderFunctionArgs } from "react-router"
import {
  fetchCostCentres,
  fetchOrgUnit,
  fetchOrgUnits,
  fetchOrgUnitTypes,
  fetchPositions,
  type CostCentre,
  type OrgUnit,
  type OrgUnitDetail,
  type OrgUnitType,
  type Paginated,
  type Position,
  type RecordStatus,
} from "@/services/organisation"
import {
  fetchCadres,
  fetchDocumentTypes,
  fetchPublicHolidays,
  fetchWorkLocations,
  type Cadre,
  type DocumentType,
  type PublicHoliday,
  type WorkLocation,
} from "@/services/records"
import {
  fetchSalaryScale,
  fetchSalaryScales,
  type SalaryScale,
  type SalaryScaleDetail,
} from "@/services/salary-scales"

export const TABS = [
  "structure",
  "positions",
  "cost-centres",
  "work-locations",
  "cadres",
  "salary-scales",
  "calendar",
  "document-types",
  "levels",
] as const
export type Tab = (typeof TABS)[number]

export type SelectedUnit = {
  unit: OrgUnitDetail
  children: OrgUnit[]
  positions: Position[]
}

export type OrganisationData = {
  tab: Tab
  types: OrgUnitType[]
  /** Structure tab: top-level units, and the unit picked in the tree */
  roots: OrgUnit[]
  selected: SelectedUnit | null
  /** Positions tab */
  positions: Paginated<Position> | null
  /** Cost centres tab */
  costCentres: Paginated<CostCentre> | null
  workLocations: Paginated<WorkLocation> | null
  cadres: Paginated<Cadre> | null
  salaryScales: Paginated<SalaryScale> | null
  /** Calendar tab: the year shown and its holidays */
  year: number
  holidays: PublicHoliday[]
  documentTypes: DocumentType[] | null
}

function status(value: string | null): RecordStatus {
  return value === "CLOSED" || value === "ALL" ? value : "OPEN"
}

/**
 * Everything the active tab shows comes from the URL (tab, unit, closed, q,
 * status, page, limit), so links and the back button work and saving only
 * needs a revalidate.
 */
export async function organisationLoader({
  request,
}: LoaderFunctionArgs): Promise<OrganisationData> {
  const params = new URL(request.url).searchParams
  const tabParam = params.get("tab")
  const tab: Tab = TABS.includes(tabParam as Tab)
    ? (tabParam as Tab)
    : "structure"
  const page = Number(params.get("page") ?? "1") || 1
  const limit = Number(params.get("limit") ?? "20") || 20
  const search = params.get("q") || undefined

  const data: OrganisationData = {
    tab,
    types: await fetchOrgUnitTypes(),
    roots: [],
    selected: null,
    positions: null,
    costCentres: null,
    workLocations: null,
    cadres: null,
    salaryScales: null,
    year: Number(params.get("year")) || new Date().getFullYear(),
    holidays: [],
    documentTypes: null,
  }
  const active = params.get("active")
  const activeFilter = {
    search,
    isActive: active ? active === "yes" : undefined,
  }

  if (tab === "structure") {
    const treeStatus: RecordStatus = params.get("closed") ? "ALL" : "OPEN"
    const unitId = params.get("unit")
    const [roots, selected] = await Promise.all([
      fetchOrgUnits({ rootsOnly: true, status: treeStatus }),
      unitId
        ? Promise.all([
            fetchOrgUnit(unitId),
            fetchOrgUnits({ parentUniqueId: unitId, status: treeStatus }),
            fetchPositions({ orgUnitUniqueId: unitId, status: "ALL" }),
          ]).catch(() => null)
        : null,
    ])
    data.roots = roots.data
    if (selected) {
      const [unit, children, positions] = selected
      data.selected = {
        unit,
        children: children.data,
        positions: positions.data,
      }
    }
  } else if (tab === "positions") {
    data.positions = await fetchPositions(
      { search, status: status(params.get("status")) },
      { page, limit }
    )
  } else if (tab === "cost-centres") {
    data.costCentres = await fetchCostCentres(activeFilter, { page, limit })
  } else if (tab === "work-locations") {
    data.workLocations = await fetchWorkLocations(activeFilter, {
      page,
      limit,
    })
  } else if (tab === "cadres") {
    data.cadres = await fetchCadres(activeFilter, { page, limit })
  } else if (tab === "salary-scales") {
    data.salaryScales = await fetchSalaryScales(activeFilter, { page, limit })
  } else if (tab === "calendar") {
    data.holidays = await fetchPublicHolidays(data.year)
  } else if (tab === "document-types") {
    data.documentTypes = await fetchDocumentTypes(true)
  }
  return data
}

export async function salaryScaleLoader({
  params,
}: LoaderFunctionArgs): Promise<SalaryScaleDetail> {
  return fetchSalaryScale(params.uniqueId!)
}
