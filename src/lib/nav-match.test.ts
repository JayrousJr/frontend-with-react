import { describe, expect, it } from "vitest"
import { matchScore } from "./nav-match"

function best(urls: string[], pathname: string, search = "") {
  let winner: string | null = null
  let top = -1
  for (const url of urls) {
    const score = matchScore(url, pathname, search)
    if (score > top) {
      top = score
      winner = url
    }
  }
  return winner
}

describe("matchScore", () => {
  const employees = ["/employees", "/employees/new", "/employees/import"]
  const contracts = [
    "/contracts",
    "/contracts?view=awaiting",
    "/contracts?view=expiring",
  ]

  it("picks the most specific path", () => {
    expect(best(employees, "/employees")).toBe("/employees")
    expect(best(employees, "/employees/new")).toBe("/employees/new")
    expect(best(employees, "/employees/0192-abc")).toBe("/employees")
  })

  it("uses query parameters to tell views apart", () => {
    expect(best(contracts, "/contracts")).toBe("/contracts")
    expect(best(contracts, "/contracts", "?view=awaiting")).toBe(
      "/contracts?view=awaiting"
    )
    expect(best(contracts, "/contracts", "?view=all&page=2")).toBe("/contracts")
  })

  it("does not match a different path that shares a prefix", () => {
    expect(matchScore("/pay", "/payroll", "")).toBe(-1)
    expect(matchScore("#", "/", "")).toBe(-1)
  })
})
