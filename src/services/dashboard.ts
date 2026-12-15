import { gql } from "./api"

/** Amounts come as decimal strings. */
type Money = string

export type Priority = "HIGH" | "MEDIUM" | "LOW"
export type ActionKind =
  | "APPROVAL"
  | "CONTRACT_EXPIRY"
  | "PROBATION_REVIEW"
  | "RETIREMENT"
  | "LICENCE_EXPIRY"
  | "SEPARATION"
  | "PAY_RUN"
  | "STATUTORY"

export type ActionItem = {
  kind: ActionKind
  process: string | null
  priority: Priority
  subject: string | null
  reference: string | null
  detail: string | null
  dueDate: string | null
  daysLeft: number | null
  waitingDays: number | null
  owners: string[]
  ownerCount: number
  link: string | null
  amount: Money | null
  mine: boolean
}

export type Breakdown = {
  key: string | null
  name: string
  count: number
  previous: number
}
export type TrendPoint = { period: string; value: Money }
export type CountByKey = { key: string; count: number }

export type Workforce = {
  headcount: number
  headcountPrevious: number
  joiners: number
  joinersPrevious: number
  leavers: number
  leaversPrevious: number
  onLeave: number
  onProbation: number
  byUnit: Breakdown[]
  byLocation: Breakdown[]
  byType: Breakdown[]
  trend: TrendPoint[]
}

export type Establishment = {
  approved: number
  filled: number
  vacant: number
  rows: {
    unitUniqueId: string | null
    unit: string
    approved: number
    filled: number
    vacant: number
    over: number
    longestVacancyDays: number | null
  }[]
  gaps: {
    positionUniqueId: string
    position: string
    unit: string | null
    vacant: number
    vacantSince: string | null
    vacantDays: number | null
    unitHead: boolean
  }[]
}

export type LeaveEntry = {
  uniqueId: string
  employeeUniqueId: string
  employee: string
  unit: string | null
  leaveType: string
  startDate: string
  endDate: string
  days: Money
  status: "APPROVED" | "PENDING"
}

export type LeaveOverview = {
  pending: number
  oldestPendingDays: number | null
  onLeave: number
  upcoming: number
  annualDaysTaken: Money
  units: {
    unitUniqueId: string | null
    unit: string
    headcount: number
    awayToday: number
    peakAway: number
    peakDay: string | null
    peakWithPending: number
    annualDaysPerHead: Money
    atRisk: boolean
  }[]
  calendar: LeaveEntry[]
}

export type DatedPerson = {
  employeeUniqueId: string
  employee: string
  unit: string | null
  date: string
  daysLeft: number
  reference: string | null
  link: string
}

export type Lifecycle = {
  contracts: DatedPerson[]
  probations: DatedPerson[]
  retirements: DatedPerson[]
  licences: DatedPerson[]
  separations: DatedPerson[]
  onboarding: number
  incomplete: CountByKey[]
}

export type PayTotals = {
  runUniqueId: string | null
  runNumber: string | null
  status: string | null
  period: string
  headcount: number
  gross: Money
  net: Money
  deductions: Money
  employerContributions: Money
  employerCost: Money
  calculatedAt: string | null
}

export type PayrollOverview = {
  current: PayTotals
  previous: PayTotals
  lines: {
    section: string
    name: string
    statutory: boolean
    amount: Money
    previous: Money
  }[]
  drivers: {
    joined: number
    joinedGross: Money
    left: number
    leftGross: Money
    continuingChange: Money
    largest: {
      employeeUniqueId: string
      employee: string
      previous: Money
      current: Money
    }[]
  }
  exceptions: CountByKey[]
  grossTrend: TrendPoint[]
  netTrend: TrendPoint[]
  controls: {
    runUniqueId: string
    runNumber: string
    period: string
    status: string
    calculatedBy: string | null
    approvedBy: string[]
    postedBy: string | null
    paidBy: string | null
    samePerson: boolean
    warnings: number
  }[]
}

export type Obligation = {
  name: string
  authority: string | null
  period: string
  employeeShare: Money
  employerShare: Money
  dueDate: string
  daysLeft: number
  status: "NOT_FINAL" | "DUE" | "OVERDUE"
  owners: string[]
  runUniqueId: string
  remittanceRecorded: boolean
}

export type Compliance = {
  obligations: Obligation[]
  withoutContract: number
  licencesExpired: number
}

export type AttendanceOverview = {
  recorded: boolean
  scheduledDays: number
  presentDays: number
  absentDays: number
  incompleteDays: number
  lateDays: number
  lateMinutes: number
  absenceRate: string
  absenceRatePrevious: string | null
  overtimeApprovedMinutes: number
  overtimePending: number
  overtimePendingMinutes: number
  correctionsPending: number
  byUnit: {
    unit: string
    scheduled: number
    absent: number
    late: number
    absenceRate: string
  }[]
}

export type Turnover = {
  leavers: number
  leaversPrevious: number
  rate: Money
  ratePrevious: Money
  voluntary: number
  involuntary: number
  other: number
  reasons: CountByKey[]
  byUnit: Breakdown[]
  averageServiceYears: Money
  leaversServiceYears: Money
}

export type Dashboard = {
  generatedAt: string
  period: string
  periodStart: string
  periodEnd: string
  previousPeriod: string
  asOf: string
  actions: ActionItem[]
  workforce: Workforce | null
  establishment: Establishment | null
  leave: LeaveOverview | null
  lifecycle: Lifecycle | null
  payroll: PayrollOverview | null
  compliance: Compliance | null
  turnover: Turnover | null
  attendance: AttendanceOverview | null
  units: { uniqueId: string; name: string }[]
  locations: { uniqueId: string; name: string }[]
}

export type DashboardFilter = {
  period?: string | null
  orgUnitUniqueId?: string | null
  workLocationUniqueId?: string | null
  employmentType?: string | null
}

const GET_DASHBOARD = /* GraphQL */ `
  query Dashboard($filter: DashboardFilter) {
    getDashboard(filter: $filter) {
      generatedAt
      period
      periodStart
      periodEnd
      previousPeriod
      asOf
      actions {
        kind
        process
        priority
        subject
        reference
        detail
        dueDate
        daysLeft
        waitingDays
        owners
        ownerCount
        link
        amount
        mine
      }
      workforce {
        headcount
        headcountPrevious
        joiners
        joinersPrevious
        leavers
        leaversPrevious
        onLeave
        onProbation
        byUnit {
          key
          name
          count
          previous
        }
        byLocation {
          key
          name
          count
          previous
        }
        byType {
          key
          name
          count
          previous
        }
        trend {
          period
          value
        }
      }
      establishment {
        approved
        filled
        vacant
        rows {
          unitUniqueId
          unit
          approved
          filled
          vacant
          over
          longestVacancyDays
        }
        gaps {
          positionUniqueId
          position
          unit
          vacant
          vacantSince
          vacantDays
          unitHead
        }
      }
      leave {
        pending
        oldestPendingDays
        onLeave
        upcoming
        annualDaysTaken
        units {
          unitUniqueId
          unit
          headcount
          awayToday
          peakAway
          peakDay
          peakWithPending
          annualDaysPerHead
          atRisk
        }
        calendar {
          uniqueId
          employeeUniqueId
          employee
          unit
          leaveType
          startDate
          endDate
          days
          status
        }
      }
      lifecycle {
        contracts {
          employeeUniqueId
          employee
          unit
          date
          daysLeft
          reference
          link
        }
        probations {
          employeeUniqueId
          employee
          unit
          date
          daysLeft
          reference
          link
        }
        retirements {
          employeeUniqueId
          employee
          unit
          date
          daysLeft
          reference
          link
        }
        licences {
          employeeUniqueId
          employee
          unit
          date
          daysLeft
          reference
          link
        }
        separations {
          employeeUniqueId
          employee
          unit
          date
          daysLeft
          reference
          link
        }
        onboarding
        incomplete {
          key
          count
        }
      }
      payroll {
        current {
          runUniqueId
          runNumber
          status
          period
          headcount
          gross
          net
          deductions
          employerContributions
          employerCost
          calculatedAt
        }
        previous {
          runUniqueId
          runNumber
          status
          period
          headcount
          gross
          net
          deductions
          employerContributions
          employerCost
          calculatedAt
        }
        lines {
          section
          name
          statutory
          amount
          previous
        }
        drivers {
          joined
          joinedGross
          left
          leftGross
          continuingChange
          largest {
            employeeUniqueId
            employee
            previous
            current
          }
        }
        exceptions {
          key
          count
        }
        grossTrend {
          period
          value
        }
        netTrend {
          period
          value
        }
        controls {
          runUniqueId
          runNumber
          period
          status
          calculatedBy
          approvedBy
          postedBy
          paidBy
          samePerson
          warnings
        }
      }
      compliance {
        withoutContract
        licencesExpired
        obligations {
          name
          authority
          period
          employeeShare
          employerShare
          dueDate
          daysLeft
          status
          owners
          runUniqueId
          remittanceRecorded
        }
      }
      attendance {
        recorded
        scheduledDays
        presentDays
        absentDays
        incompleteDays
        lateDays
        lateMinutes
        absenceRate
        absenceRatePrevious
        overtimeApprovedMinutes
        overtimePending
        overtimePendingMinutes
        correctionsPending
        byUnit {
          unit
          scheduled
          absent
          late
          absenceRate
        }
      }
      turnover {
        leavers
        leaversPrevious
        rate
        ratePrevious
        voluntary
        involuntary
        other
        reasons {
          key
          count
        }
        byUnit {
          key
          name
          count
          previous
        }
        averageServiceYears
        leaversServiceYears
      }
      units {
        uniqueId
        name
      }
      locations {
        uniqueId
        name
      }
    }
  }
`

export async function fetchDashboard(
  filter: DashboardFilter
): Promise<Dashboard> {
  const data = await gql<{ getDashboard: Dashboard }>(GET_DASHBOARD, {
    filter,
  })
  return data.getDashboard
}
