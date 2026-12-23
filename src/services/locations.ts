import { gql } from "./api"

/**
 * Tanzania's regions, districts and wards (2022 census), for employees'
 * home wards, work locations and the leave fare table.
 */

export type Place = { uniqueId: string; name: string }

export type Ward = {
  uniqueId: string
  name: string
  council: string
  district: string
  districtUniqueId: string
  region: string
  regionUniqueId: string
}

export const WARD_FIELDS = `uniqueId name council district districtUniqueId region regionUniqueId`

/** "Kariakoo, Ilala, Dar es Salaam" */
export const wardLabel = (w: Ward) => `${w.name}, ${w.district}, ${w.region}`

export async function fetchRegions(): Promise<Place[]> {
  const data = await gql<{ getRegions: Place[] }>(
    `query { getRegions { uniqueId name } }`
  )
  return data.getRegions
}

/** A region's districts; every district, named with its region, when left out. */
export async function fetchDistricts(
  regionUniqueId?: string
): Promise<Place[]> {
  const data = await gql<{ getDistricts: Place[] }>(
    `query($r: String) { getDistricts(regionUniqueId: $r) { uniqueId name } }`,
    { r: regionUniqueId ?? null }
  )
  return data.getDistricts
}

export async function fetchWards(districtUniqueId: string): Promise<Ward[]> {
  const data = await gql<{ getWards: Ward[] }>(
    `query($d: String!) { getWards(districtUniqueId: $d) { ${WARD_FIELDS} } }`,
    { d: districtUniqueId }
  )
  return data.getWards
}

/** HR sets an employee's home ward; null clears it. */
export async function setEmployeeHomeWard(
  employeeUniqueId: string,
  wardUniqueId: string | null
): Promise<Ward | null> {
  const data = await gql<{ setEmployeeHomeWard: Ward | null }>(
    `mutation($e: String!, $w: String) {
      setEmployeeHomeWard(employeeUniqueId: $e, wardUniqueId: $w) { ${WARD_FIELDS} }
    }`,
    { e: employeeUniqueId, w: wardUniqueId }
  )
  return data.setEmployeeHomeWard
}

/** The signed-in employee sets their own home ward. */
export async function setMyHomeWard(
  wardUniqueId: string
): Promise<Ward | null> {
  const data = await gql<{ setMyHomeWard: Ward | null }>(
    `mutation($w: String!) { setMyHomeWard(wardUniqueId: $w) { ${WARD_FIELDS} } }`,
    { w: wardUniqueId }
  )
  return data.setMyHomeWard
}
