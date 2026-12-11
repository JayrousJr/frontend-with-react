import { gql } from "./api"

/**
 * Runtime settings an administrator edits on the System settings page. The
 * backend owns the defaults and validation (backend/src/settings.rs); these
 * types mirror its GraphQL schema.
 */

export type GeneralSettings = {
  appName: string
  supportEmail: string | null
}

export type LocalisationSettings = {
  defaultLocale: string
  timezone: string
  currency: string
  dateFormat: string
}

export type SecuritySettings = {
  allowSelfRegistration: boolean
  googleSignInEnabled: boolean
  passwordMinLength: number
  maxLoginAttempts: number
  lockoutMinutes: number
  passwordResetMinutes: number
  emailVerificationDays: number
}

export type RetentionSettings = {
  softDeletedDays: number
}

export type Settings = {
  general: GeneralSettings
  localisation: LocalisationSettings
  security: SecuritySettings
  retention: RetentionSettings
  updatedAt: string | null
}

/** What the app needs before anyone signs in. */
export type PublicSettings = GeneralSettings &
  LocalisationSettings & {
    allowSelfRegistration: boolean
    googleSignInEnabled: boolean
    passwordMinLength: number
  }

export type UpdateSettingsInput = {
  general?: Partial<GeneralSettings>
  localisation?: Partial<LocalisationSettings>
  security?: Partial<SecuritySettings>
  retention?: Partial<RetentionSettings>
}

/** Used until the server answers, and if it never does. */
export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  appName: "HRMS",
  supportEmail: null,
  defaultLocale: "en",
  timezone: "Africa/Dar_es_Salaam",
  currency: "TZS",
  dateFormat: "dd/MM/yyyy",
  allowSelfRegistration: false,
  googleSignInEnabled: false,
  passwordMinLength: 8,
}

const SETTINGS_FIELDS = `
  general { appName supportEmail }
  localisation { defaultLocale timezone currency dateFormat }
  security {
    allowSelfRegistration googleSignInEnabled passwordMinLength
    maxLoginAttempts lockoutMinutes passwordResetMinutes emailVerificationDays
  }
  retention { softDeletedDays }
  updatedAt
`

const GET_PUBLIC_SETTINGS = `
query GetPublicSettings {
  getPublicSettings {
    appName supportEmail defaultLocale timezone currency dateFormat
    allowSelfRegistration googleSignInEnabled passwordMinLength
  }
}`

const GET_SETTINGS = `
query GetSettings {
  getSettings { ${SETTINGS_FIELDS} }
  getDateFormats
  getSupportedLocales
}`

const UPDATE_SETTINGS = `
mutation UpdateSettings($input: UpdateSettingsInput!) {
  updateSettings(input: $input) {
    message
    data { ${SETTINGS_FIELDS} }
  }
}`

export async function fetchPublicSettings(): Promise<PublicSettings> {
  const data = await gql<{ getPublicSettings: PublicSettings }>(
    GET_PUBLIC_SETTINGS
  )
  return data.getPublicSettings
}

/** Needs settings.read. */
export async function fetchSettings(): Promise<{
  settings: Settings
  dateFormats: string[]
  locales: string[]
}> {
  const data = await gql<{
    getSettings: Settings
    getDateFormats: string[]
    getSupportedLocales: string[]
  }>(GET_SETTINGS)
  return {
    settings: data.getSettings,
    dateFormats: data.getDateFormats,
    locales: data.getSupportedLocales,
  }
}

/** Needs settings.manage. Groups and fields left out stay as they are. */
export async function updateSettings(
  input: UpdateSettingsInput
): Promise<{ message: string; data: Settings }> {
  const data = await gql<
    { updateSettings: { message: string; data: Settings } },
    { input: UpdateSettingsInput }
  >(UPDATE_SETTINGS, { input })
  return data.updateSettings
}
