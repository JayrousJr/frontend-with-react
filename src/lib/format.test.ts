import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import enTranslation from "@/config/locales/en/translation.json"
import swTranslation from "@/config/locales/sw/translation.json"

// The real i18n config touches localStorage (unavailable in the node test
// environment), so stub `t` to echo the resolved key and count — the logic
// under test is which key formatRelativeTime picks, not the translation text.
vi.mock("@/config/i18n", () => ({
  default: {
    language: "en",
    t: (key: string, opts?: { count?: number }) =>
      opts?.count !== undefined ? `${key}:${opts.count}` : key,
  },
}))

import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatCalendarDate,
  formatRelativeTime,
  setDisplaySettings,
  todayIso,
} from "./format"

const NOW = new Date("2026-07-05T12:00:00Z")

function minutes(n: number) {
  return new Date(NOW.getTime() + n * 60_000)
}
function hours(n: number) {
  return minutes(n * 60)
}
function days(n: number) {
  return hours(n * 24)
}

describe("formatRelativeTime", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("handles null/undefined and invalid input", () => {
    expect(formatRelativeTime(null)).toBe("N/A")
    expect(formatRelativeTime(undefined)).toBe("N/A")
    expect(formatRelativeTime("not-a-date")).toBe("Invalid Date")
  })

  it("accepts both Date objects and ISO strings", () => {
    expect(formatRelativeTime(minutes(-5))).toBe("time.minute:5")
    expect(formatRelativeTime(minutes(-5).toISOString())).toBe("time.minute:5")
  })

  it("formats past dates", () => {
    expect(formatRelativeTime(minutes(-0.5))).toBe("time.justNow")
    expect(formatRelativeTime(minutes(-30))).toBe("time.minute:30")
    expect(formatRelativeTime(hours(-3))).toBe("time.hour:3")
    expect(formatRelativeTime(days(-2))).toBe("time.day:2")
  })

  it("formats future dates (e.g. session expiry) instead of collapsing to justNow", () => {
    // Regression: `now - date` is negative for future dates, and a plain
    // `diffInSeconds < 60` check is true for every negative diff, so an
    // expiry a week out rendered as "Just now".
    expect(formatRelativeTime(minutes(0.5))).toBe("time.soon")
    expect(formatRelativeTime(minutes(30))).toBe("time.in_minute:30")
    expect(formatRelativeTime(hours(3))).toBe("time.in_hour:3")
    expect(formatRelativeTime(days(7))).toBe("time.in_day:7")
    expect(formatRelativeTime(days(60))).toBe("time.in_month:2")
    expect(formatRelativeTime(days(730))).toBe("time.in_year:2")
  })

  it("uses month/year keys for long spans, not the day key", () => {
    // Regression: the month and year branches both called t("time.day").
    expect(formatRelativeTime(days(-45))).toBe("time.month:1")
    expect(formatRelativeTime(days(-400))).toBe("time.year:1")
  })
})

describe("time translation keys", () => {
  // formatRelativeTime resolves keys dynamically (`time.in_${unit}` plus
  // i18next `_one`/`_other` plural suffixes), so a missing key fails silently
  // at runtime — assert the full matrix exists in every locale instead.
  const units = ["minute", "hour", "day", "month", "year"]
  const expectedKeys = [
    "justNow",
    "soon",
    ...units.flatMap((u) => [
      `${u}_one`,
      `${u}_other`,
      `in_${u}_one`,
      `in_${u}_other`,
    ]),
  ]

  it.each([
    ["en", enTranslation],
    ["sw", swTranslation],
  ])("%s locale has every relative-time key", (_locale, translation) => {
    const time = (translation as { time: Record<string, string> }).time
    for (const key of expectedKeys) {
      expect(time, `missing time.${key}`).toHaveProperty(key)
    }
  })
})

describe("dates and amounts follow the display settings", () => {
  // 21:30 UTC on 31 Dec is already 1 Jan in Dar es Salaam (UTC+3).
  const lateUtc = "2026-12-31T21:30:00Z"

  afterEach(() => {
    setDisplaySettings({
      timezone: "Africa/Dar_es_Salaam",
      currency: "TZS",
      dateFormat: "dd/MM/yyyy",
    })
  })

  it("shows dates in the organisation's timezone and format", () => {
    expect(formatDate(lateUtc)).toBe("01/01/2027")
    expect(formatDateTime(lateUtc)).toBe("01/01/2027 00:30")

    setDisplaySettings({
      timezone: "UTC",
      currency: "TZS",
      dateFormat: "yyyy-MM-dd",
    })
    expect(formatDate(lateUtc)).toBe("2026-12-31")
    expect(formatDateTime(lateUtc)).toBe("2026-12-31 21:30")
  })

  it("supports every backend date format", () => {
    setDisplaySettings({
      timezone: "UTC",
      currency: "TZS",
      dateFormat: "MM/dd/yyyy",
    })
    expect(formatDate("2026-03-09T12:00:00Z")).toBe("03/09/2026")
    setDisplaySettings({
      timezone: "UTC",
      currency: "TZS",
      dateFormat: "dd MMM yyyy",
    })
    expect(formatDate("2026-03-09T12:00:00Z")).toBe("09 Mar 2026")
  })

  it("shows calendar dates without shifting them across timezones", () => {
    setDisplaySettings({
      timezone: "Pacific/Honolulu",
      currency: "TZS",
      dateFormat: "dd MMM yyyy",
    })
    expect(formatCalendarDate("2026-07-01")).toBe("01 Jul 2026")
    expect(formatCalendarDate(null)).toBe("—")
  })

  it("knows today's date in the organisation's timezone", () => {
    // 22:30 UTC on 30 June is already 1 July in Dar es Salaam.
    expect(todayIso(new Date("2026-06-30T22:30:00Z"))).toBe("2026-07-01")
    setDisplaySettings({
      timezone: "UTC",
      currency: "TZS",
      dateFormat: "dd/MM/yyyy",
    })
    expect(todayIso(new Date("2026-06-30T22:30:00Z"))).toBe("2026-06-30")
  })

  it("uses the configured currency unless one is given", () => {
    expect(formatCurrency(1250000)).toContain("1,250,000")
    expect(formatCurrency(1250000)).toMatch(/TSh|TZS/)
    setDisplaySettings({
      timezone: "UTC",
      currency: "USD",
      dateFormat: "dd/MM/yyyy",
    })
    expect(formatCurrency(12.5)).toBe("$12.50")
    expect(formatCurrency(12.5, "EUR")).toBe("€12.50")
  })
})
