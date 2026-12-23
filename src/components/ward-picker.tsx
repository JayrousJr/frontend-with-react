import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { ComboboxSelect } from "@/components/ui/combobox-select"
import {
  fetchDistricts,
  fetchRegions,
  fetchWards,
  type Place,
  type Ward,
} from "@/services/locations"

/**
 * Region, then district, then ward. `value` is the ward's uniqueId;
 * `initial` is the ward already chosen, so its region and district show.
 */
export function WardPicker({
  value,
  initial,
  onChange,
  disabled,
  id,
}: {
  value: string | null | undefined
  initial?: Ward | null
  onChange: (wardUniqueId: string | null, ward: Ward | null) => void
  disabled?: boolean
  id?: string
}) {
  const { t } = useTranslation()
  const [region, setRegion] = useState(initial?.regionUniqueId ?? "")
  const [district, setDistrict] = useState(initial?.districtUniqueId ?? "")
  const [regions, setRegions] = useState<Place[]>([])
  const [districts, setDistricts] = useState<Place[]>([])
  const [wards, setWards] = useState<Ward[]>([])

  useEffect(() => {
    fetchRegions().then(setRegions, () => setRegions([]))
  }, [])
  useEffect(() => {
    if (!region) return
    let live = true
    fetchDistricts(region).then(
      (d) => live && setDistricts(d),
      () => live && setDistricts([])
    )
    return () => {
      live = false
    }
  }, [region])
  useEffect(() => {
    if (!district) return
    let live = true
    fetchWards(district).then(
      (w) => live && setWards(w),
      () => live && setWards([])
    )
    return () => {
      live = false
    }
  }, [district])

  // Two wards of the same name in a district sit under different councils.
  const counts = new Map<string, number>()
  for (const w of wards) counts.set(w.name, (counts.get(w.name) ?? 0) + 1)

  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <ComboboxSelect
        id={id}
        options={regions.map((r) => ({ value: r.uniqueId, label: r.name }))}
        value={region}
        onValueChange={(r) => {
          setRegion(r)
          setDistrict("")
          setDistricts([])
          setWards([])
          onChange(null, null)
        }}
        placeholder={t("locations.region")}
        disabled={disabled}
      />
      <ComboboxSelect
        options={(region ? districts : []).map((d) => ({
          value: d.uniqueId,
          label: d.name,
        }))}
        value={district}
        onValueChange={(d) => {
          setDistrict(d)
          setWards([])
          onChange(null, null)
        }}
        placeholder={t("locations.district")}
        disabled={disabled || !region}
      />
      <ComboboxSelect
        options={(district ? wards : []).map((w) => ({
          value: w.uniqueId,
          label:
            (counts.get(w.name) ?? 0) > 1 ? `${w.name} (${w.council})` : w.name,
        }))}
        value={value ?? ""}
        onValueChange={(w) =>
          onChange(w, wards.find((x) => x.uniqueId === w) ?? null)
        }
        placeholder={t("locations.ward")}
        disabled={disabled || !district}
      />
    </div>
  )
}
