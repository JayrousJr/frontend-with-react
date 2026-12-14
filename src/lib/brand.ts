/**
 * The organisation's brand colour (Settings, Branding) drives the theme's
 * primary colour: main buttons, the current menu item and focus rings. It is
 * set on <html> as inline custom properties, which win over both the light
 * and the dark values in index.css.
 */

const BRAND_VARS = [
  "--primary",
  "--primary-foreground",
  "--ring",
  "--signal",
  "--signal-foreground",
  "--sidebar-primary",
  "--sidebar-primary-foreground",
  "--sidebar-ring",
  "--chart-1",
] as const

export function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value)
}

/** WCAG relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

/** Near-white or near-black, whichever reads better on `hex`. */
export function readableOn(hex: string): string {
  const l = luminance(hex)
  const contrastWhite = 1.05 / (l + 0.05)
  const contrastBlack = (l + 0.05) / 0.05
  return contrastWhite >= contrastBlack ? "#fdfcfa" : "#16130f"
}

export function applyBrand(primary: string): void {
  const root = document.documentElement.style
  if (!isHexColor(primary)) {
    for (const name of BRAND_VARS) root.removeProperty(name)
    return
  }
  const foreground = readableOn(primary)
  for (const name of [
    "--primary",
    "--ring",
    "--signal",
    "--sidebar-primary",
    "--sidebar-ring",
    "--chart-1",
  ]) {
    root.setProperty(name, primary)
  }
  for (const name of [
    "--primary-foreground",
    "--signal-foreground",
    "--sidebar-primary-foreground",
  ]) {
    root.setProperty(name, foreground)
  }
}
