import { describe, expect, it } from "vitest"
import type { RouteObject, UIMatch } from "react-router"

import { buildCrumbs, isIdSegment } from "./breadcrumbs"

const tree: RouteObject[] = [
  {
    path: "/",
    children: [
      { path: "/leave", handle: { title: () => "Leave" } },
      { path: "/leave/types", handle: { title: () => "Leave types" } },
      {
        path: "/leave/types/:uniqueId",
        handle: {
          title: (d: unknown) => (d as { name: string } | undefined)?.name,
        },
      },
      {
        path: "/exits/:uniqueId",
        handle: {
          title: (d: unknown) => (d as { name: string } | undefined)?.name,
        },
      },
      {
        path: "/exits/:uniqueId/certificate",
        handle: { title: "Certificate" },
      },
      { path: "*" },
    ],
  },
]

const leaf = (title: unknown, data: unknown) =>
  [
    {
      id: "x",
      pathname: "",
      params: {},
      data,
      loaderData: data,
      handle: { title },
    },
  ] as UIMatch[]

const ID = "01a2735f-fa41-74de-b3e6-ab2a3f727a55"

describe("buildCrumbs", () => {
  it("names the last crumb from the page's loaded data", () => {
    const crumbs = buildCrumbs(
      `/leave/types/${ID}`,
      leaf((d: { name: string }) => d.name, { name: "Sick leave" }),
      tree,
      "Details"
    )
    expect(crumbs.map((c) => c.label)).toEqual([
      "Leave",
      "Leave types",
      "Sick leave",
    ])
    expect(crumbs[1].href).toBe("/leave/types")
  })

  it("shows an id it can't name as the fallback label", () => {
    const crumbs = buildCrumbs(
      `/exits/${ID}/certificate`,
      leaf("Certificate", null),
      tree,
      "Details"
    )
    expect(crumbs.map((c) => c.label)).toEqual([
      "Exits",
      "Details",
      "Certificate",
    ])
  })

  it("capitalises segments with no titled route", () => {
    const crumbs = buildCrumbs("/system-settings", [], tree, "Details")
    expect(crumbs[0].label).toBe("System settings")
  })
})

describe("isIdSegment", () => {
  it("tells ids from words", () => {
    expect(isIdSegment(ID)).toBe(true)
    expect(isIdSegment("calendar")).toBe(false)
    expect(isIdSegment("system-settings")).toBe(false)
  })
})
