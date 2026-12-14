import axios from "axios"

import { api } from "./api"

/**
 * Errors on a blob request arrive as a Blob, so the server's translated
 * message has to be read out of it.
 */
export async function blobError(error: unknown): Promise<unknown> {
  if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const body = JSON.parse(await error.response.data.text())
      if (typeof body?.message === "string") return new Error(body.message)
    } catch {
      // not JSON; keep the original error
    }
  }
  return error
}

/**
 * Fetches a PDF the server makes (payslips, certificates) with the access
 * token, which a plain link would not carry. "open" shows it in a new tab,
 * where it can be printed; "download" saves it under the server's file name.
 * The `x-lang` header the api client adds picks the document's language.
 */
export async function getPdf(path: string, mode: "open" | "download") {
  const response = await api
    .get<Blob>(path, { responseType: "blob" })
    .catch(async (error) => Promise.reject(await blobError(error)))
  const disposition = String(response.headers["content-disposition"] ?? "")
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? "document.pdf"
  const url = URL.createObjectURL(response.data)
  const link = document.createElement("a")
  link.href = url
  if (mode === "open") {
    link.target = "_blank"
    link.rel = "noopener"
  } else {
    link.download = filename
  }
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export const payslipPdfPath = (uniqueId: string) =>
  `/payslips/${encodeURIComponent(uniqueId)}/pdf`

export const certificatePdfPath = (exitUniqueId: string) =>
  `/exits/${encodeURIComponent(exitUniqueId)}/certificate/pdf`

export const rosterPdfPath = (uniqueId: string) =>
  `/rosters/${encodeURIComponent(uniqueId)}/pdf`
