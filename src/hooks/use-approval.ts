import { useEffect, useState } from "react"

import {
  fetchApproval,
  type Approval,
  type Process,
} from "@/services/approvals"

/**
 * The record's latest approval run. `version` is anything that changes when
 * the record reloads (its loader data, say), so the run reloads with it.
 * Until the first answer it is undefined; null means never submitted.
 */
export function useApproval(
  process: Process,
  recordUniqueId: string,
  version: unknown
): Approval | null | undefined {
  const [loaded, setLoaded] = useState<{
    record: string
    approval: Approval | null
  }>()
  useEffect(() => {
    let live = true
    fetchApproval(process, recordUniqueId)
      .then(
        (approval) => live && setLoaded({ record: recordUniqueId, approval })
      )
      .catch(
        () => live && setLoaded({ record: recordUniqueId, approval: null })
      )
    return () => {
      live = false
    }
  }, [process, recordUniqueId, version])
  return loaded?.record === recordUniqueId ? loaded.approval : undefined
}
