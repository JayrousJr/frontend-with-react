import type { LoaderFunctionArgs } from "react-router"

import {
  IMPORT_KINDS,
  IMPORT_SLUGS,
  fetchImportKinds,
  type ImportKindInfo,
} from "@/services/imports"

export async function importsLoader(): Promise<ImportKindInfo[]> {
  return fetchImportKinds()
}

export type ImportData = { info: ImportKindInfo }

/** One import, by its URL segment; 404 when unknown or not allowed. */
export async function importLoader({
  params,
}: LoaderFunctionArgs): Promise<ImportData> {
  const kind = IMPORT_KINDS.find((k) => IMPORT_SLUGS[k] === params.kind)
  const info = kind && (await fetchImportKinds()).find((k) => k.kind === kind)
  if (!info) throw new Response("Not found", { status: 404 })
  return { info }
}
