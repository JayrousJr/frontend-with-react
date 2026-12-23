import type { SeparationReason } from "./employees"
import type { EmploymentType } from "./employees"
import { api, gql } from "./api"

/**
 * Runtime settings an administrator edits on the System settings page. The
 * backend owns the defaults and validation (backend/src/settings.rs); these
 * types mirror its GraphQL schema.
 */

export const ORG_CLASSIFICATIONS = [
  "PRIVATE",
  "PUBLIC",
  "GOVERNMENT",
  "NGO",
  "EDUCATION",
  "HEALTHCARE",
  "OTHER",
] as const
export type OrgClassification = (typeof ORG_CLASSIFICATIONS)[number]

export const JURISDICTIONS = ["MAINLAND", "ZANZIBAR"] as const
export type Jurisdiction = (typeof JURISDICTIONS)[number]

/** The employer's legal identity, shown on payslips and statutory returns. */
export type OrganisationSettings = {
  legalName: string
  tradingName: string | null
  registrationNumber: string | null
  /** TRA TIN, nine digits */
  tin: string | null
  /** VAT registration number */
  vrn: string | null
  classification: OrgClassification
  jurisdiction: Jurisdiction
  phone: string | null
  email: string | null
  postalAddress: string | null
  physicalAddress: string | null
  /** File uri of the logo printed on documents */
  logoUri: string | null
}

/** The organisation's colours, `#rrggbb`. */
export type BrandingSettings = {
  /** Main buttons, the current menu item, document titles */
  primaryColor: string
  /** The short stretch at the start of the document header rule */
  accentColor: string
}

export const DEFAULT_PRIMARY_COLOR = "#e65909"
export const DEFAULT_ACCENT_COLOR = "#16130f"

/** Details that can go in the document header, under the logo. */
export const HEADER_FIELDS = [
  "LOGO",
  "LEGAL_NAME",
  "TRADING_NAME",
  "POSTAL_ADDRESS",
  "PHYSICAL_ADDRESS",
  "PHONE",
  "EMAIL",
  "TIN",
  "VRN",
  "REGISTRATION_NUMBER",
] as const
export type HeaderField = (typeof HEADER_FIELDS)[number]

export type DocumentSettings = {
  /** In the order they are printed */
  headerFields: HeaderField[]
  /** Logo height on PDFs, in millimetres */
  logoHeight: number
}

/** Smallest and largest logo height on PDFs, in millimetres. */
export const LOGO_HEIGHT_MM = [8, 35] as const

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

export type EmployeeSettings = {
  numberPrefix: string
  numberDigits: number
  minimumAge: number
  retirementAge: number
  enforceHeadcount: boolean
  licenceWarningDays: number
  requireChangeApproval: boolean
}

/** Prefixes for the codes the server gives new records, e.g. POS0007. */
export type CodeSettings = {
  orgUnitPrefix: string
  positionPrefix: string
  costCentrePrefix: string
  workLocationPrefix: string
  cadrePrefix: string
  documentTypePrefix: string
  salaryScalePrefix: string
  payComponentPrefix: string
  leaveTypePrefix: string
  leaveRequestPrefix: string
  shiftTypePrefix: string
  digits: number
}

export type ContractSettings = {
  numberPrefix: string
  numberDigits: number
  allowedTypes: EmploymentType[]
  requireReview: boolean
  separateDuties: boolean
  /** Days before expiry when HR is reminded, largest first */
  reminderDays: number[]
  maxProbationMonths: number
  /** 0 for no limit */
  maxFixedTermMonths: number
  defaultNoticeDays: number
  /** Empty uses the jurisdiction's labour law */
  defaultFramework: string
}

/** How basic pay is set on contracts: from a salary grade, typed, or either. */
export type PaySettings = {
  useGrades: boolean
  allowUngraded: boolean
  /** Statutory rates are published by someone other than who drafted them */
  separateDuties: boolean
  /** Part-month pay is worked out by calendar days */
  prorate: boolean
  /** Approvals a pay run needs, each from a different person (1 to 3) */
  approvalLevels: number
  /** Net pay moving more than this percent on last month is flagged */
  netChangePercent: number
  salaryExpenseAccount: string
  contributionsExpenseAccount: string
  netPayAccount: string
  deductionsAccount: string
}

export type LeaveSettings = {
  /** Off: requests are approved as they are entered */
  requireApproval: boolean
  /** Whoever entered a request may not approve it */
  separateDuties: boolean
  /** Code of the earning leave fares are paid under */
  fareComponent?: string | null
}

export type ShiftSettings = {
  /** Least rest between shifts, in hours */
  dailyRestHours: number
  /** Most days worked in a row before a day off */
  maxConsecutiveDays: number
  /** Longest shift, breaks left out */
  maxShiftHours: number
  /** "HH:MM" */
  nightStart: string
  nightEnd: string
  /** Off: swaps apply as soon as they are asked for */
  requireSwapApproval: boolean
  separateDuties: boolean
}

export type AttendanceSettings = {
  /** Minutes late in or early out that are let pass */
  graceMinutes: number
  /** The working day of staff on no roster, "HH:MM" */
  dayStart: string
  dayEnd: string
  breakMinutes: number
  /** Most overtime approved in a cycle before a note is needed */
  maxOvertimeHours: number
  overtimeCycleDays: number
  /** Percent of the hourly basic */
  ordinaryRate: number
  nightRate: number
  restDayRate: number
  holidayRate: number
  /** Pay component code overtime is paid under */
  overtimeComponent: string | null
  requireApproval: boolean
  separateDuties: boolean
}

export type ExitSettings = {
  /** Off: a submitted exit goes straight to clearance */
  requireApproval: boolean
  separateDuties: boolean
  /** The checklist each approved exit starts with */
  clearanceItems: string[]
  /** Final pay: one day's basic is the monthly basic divided by this */
  dailyRateDivisor: number
  noticePayReasons: SeparationReason[]
  noticeRecoveryReasons: SeparationReason[]
  /** Empty until a lawyer has confirmed which reasons earn severance */
  severanceReasons: SeparationReason[]
  severanceDaysPerYear: number
  severanceMaxYears: number
  severanceMinMonths: number
  recoverLoans: boolean
  /** Pay component codes that say how these are taxed and booked */
  leavePayComponent: string | null
  noticePayComponent: string | null
  severanceComponent: string | null
}

export const WEEKDAYS = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
] as const
export type Weekday = (typeof WEEKDAYS)[number]

export type CalendarSettings = {
  workingDays: Weekday[]
  weeklyHours: number
}

export type Settings = {
  organisation: OrganisationSettings
  general: GeneralSettings
  localisation: LocalisationSettings
  security: SecuritySettings
  retention: RetentionSettings
  employees: EmployeeSettings
  contracts: ContractSettings
  pay: PaySettings
  leave: LeaveSettings
  shifts: ShiftSettings
  attendance: AttendanceSettings
  exits: ExitSettings
  codes: CodeSettings
  calendar: CalendarSettings
  branding: BrandingSettings
  documents: DocumentSettings
  updatedAt: string | null
}

/** What the app needs before anyone signs in. */
export type PublicSettings = GeneralSettings &
  LocalisationSettings & {
    allowSelfRegistration: boolean
    googleSignInEnabled: boolean
    passwordMinLength: number
    /** For document headers */
    organisationName: string
    logoUri: string | null
    primaryColor: string
    accentColor: string
  }

export type UpdateSettingsInput = {
  organisation?: Partial<Omit<OrganisationSettings, "logoUri">> & {
    /** An uploaded image; null removes the logo */
    logoUniqueId?: string | null
  }
  general?: Partial<GeneralSettings>
  localisation?: Partial<LocalisationSettings>
  security?: Partial<SecuritySettings>
  retention?: Partial<RetentionSettings>
  employees?: Partial<EmployeeSettings>
  contracts?: Partial<ContractSettings>
  pay?: Partial<PaySettings>
  leave?: Partial<LeaveSettings>
  shifts?: Partial<ShiftSettings>
  attendance?: Partial<AttendanceSettings>
  exits?: Partial<ExitSettings>
  codes?: Partial<CodeSettings>
  calendar?: Partial<CalendarSettings>
  branding?: Partial<BrandingSettings>
  documents?: Partial<DocumentSettings>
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
  organisationName: "",
  logoUri: null,
  primaryColor: DEFAULT_PRIMARY_COLOR,
  accentColor: DEFAULT_ACCENT_COLOR,
}

const SETTINGS_FIELDS = `
  organisation {
    legalName tradingName registrationNumber tin vrn classification jurisdiction
    phone email postalAddress physicalAddress logoUri
  }
  general { appName supportEmail }
  localisation { defaultLocale timezone currency dateFormat }
  security {
    allowSelfRegistration googleSignInEnabled passwordMinLength
    maxLoginAttempts lockoutMinutes passwordResetMinutes emailVerificationDays
  }
  retention { softDeletedDays }
  employees {
    numberPrefix numberDigits minimumAge retirementAge enforceHeadcount
    licenceWarningDays requireChangeApproval
  }
  contracts {
    numberPrefix numberDigits allowedTypes requireReview separateDuties
    reminderDays maxProbationMonths maxFixedTermMonths defaultNoticeDays
    defaultFramework
  }
  pay {
    useGrades allowUngraded separateDuties prorate approvalLevels netChangePercent
    salaryExpenseAccount contributionsExpenseAccount netPayAccount deductionsAccount
  }
  leave { requireApproval separateDuties fareComponent }
  shifts {
    dailyRestHours maxConsecutiveDays maxShiftHours nightStart nightEnd
    requireSwapApproval separateDuties
  }
  attendance {
    graceMinutes dayStart dayEnd breakMinutes maxOvertimeHours overtimeCycleDays
    ordinaryRate nightRate restDayRate holidayRate overtimeComponent requireApproval
    separateDuties
  }
  exits {
    requireApproval separateDuties clearanceItems dailyRateDivisor noticePayReasons
    noticeRecoveryReasons severanceReasons severanceDaysPerYear severanceMaxYears
    severanceMinMonths recoverLoans leavePayComponent noticePayComponent severanceComponent
  }
  codes {
    orgUnitPrefix positionPrefix costCentrePrefix workLocationPrefix
    cadrePrefix documentTypePrefix salaryScalePrefix payComponentPrefix
    leaveTypePrefix leaveRequestPrefix shiftTypePrefix digits
  }
  calendar { workingDays weeklyHours }
  branding { primaryColor accentColor }
  documents { headerFields logoHeight }
  updatedAt
`

const GET_PUBLIC_SETTINGS = `
query GetPublicSettings {
  getPublicSettings {
    appName supportEmail defaultLocale timezone currency dateFormat
    allowSelfRegistration googleSignInEnabled passwordMinLength
    organisationName logoUri primaryColor accentColor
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

/** Uploads an image and makes it the logo on documents. */
export async function uploadLogo(
  file: File,
  options: { onProgress: (percent: number) => void; signal: AbortSignal }
): Promise<{ message: string; logoUri: string | null }> {
  const form = new FormData()
  form.append("file", file)
  form.append("folder", "images/branding")
  const { data } = await api.post<{ data: { uniqueId: string } }>(
    "/files/upload",
    form,
    {
      signal: options.signal,
      onUploadProgress: (event) => {
        if (event.total)
          options.onProgress(Math.round((event.loaded * 100) / event.total))
      },
    }
  )
  return setLogo(data.data.uniqueId)
}

/** Sets or, with null, removes the logo. */
export async function setLogo(
  logoUniqueId: string | null
): Promise<{ message: string; logoUri: string | null }> {
  const saved = await updateSettings({ organisation: { logoUniqueId } })
  return { message: saved.message, logoUri: saved.data.organisation.logoUri }
}
