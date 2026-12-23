import {
  Building2Icon,
  Settings2Icon,
  ShieldCheckIcon,
  TerminalSquareIcon,
  IdCardIcon,
  FileSignatureIcon,
  LogOutIcon,
  PlaneIcon,
  CalendarClockIcon,
  TimerIcon,
  UserRoundIcon,
  FileSpreadsheetIcon,
  WalletIcon,
  ListChecksIcon,
} from "lucide-react"
import { ROUTES } from "@/routes/routeConstants"
import { PERMISSIONS } from "@/lib/permissions"
import i18n from "@/config/i18n"
const t = i18n.t
export const logo = "../logo.png"
export const llogo = "../llogo.png"
export const userImg = "../user.png"

export type NavSubItem = {
  id: string
  title: () => string
  url: string
  /** Hidden from the sidebar unless the user holds every listed permission (admin bypasses). */
  requiredPermissions?: string[]
}

/** An item without `items` is a plain link to `url`. */
export type NavMainItem = {
  id: string
  title: () => string
  url: string
  icon?: any
  isActive?: boolean
  requiredPermissions?: string[]
  /** Shown only to accounts linked to an employee (self-service) */
  requiresEmployee?: boolean
  items?: NavSubItem[]
}

export const navMain: NavMainItem[] = [
  {
    id: "dashboard",
    title: () => t("dashboards.navMain.dashboard.title"),
    url: ROUTES.DASHBOARD,
    icon: TerminalSquareIcon,
  },
  {
    id: "me",
    title: () => t("dashboards.navMain.me.title"),
    url: "#",
    icon: UserRoundIcon,
    requiresEmployee: true,
    items: [
      {
        id: "me-profile",
        title: () => t("dashboards.navMain.me.profile"),
        url: ROUTES.MY_PROFILE,
      },
      {
        id: "me-leave",
        title: () => t("dashboards.navMain.me.leave"),
        url: ROUTES.MY_LEAVE,
      },
      {
        id: "me-payslips",
        title: () => t("dashboards.navMain.me.payslips"),
        url: ROUTES.MY_PAYSLIPS,
      },
      {
        id: "me-roster",
        title: () => t("dashboards.navMain.me.roster"),
        url: ROUTES.MY_ROSTER,
      },
      {
        id: "me-requests",
        title: () => t("dashboards.navMain.me.requests"),
        url: ROUTES.MY_REQUESTS,
      },
    ],
  },

  {
    id: "approvals",
    title: () => t("dashboards.navMain.approvals.title"),
    url: "#",
    icon: ListChecksIcon,
    items: [
      {
        id: "approvals-inbox",
        title: () => t("dashboards.navMain.approvals.inbox"),
        url: ROUTES.APPROVALS,
      },
      {
        id: "approvals-flows",
        title: () => t("dashboards.navMain.approvals.flows"),
        url: ROUTES.APPROVAL_FLOWS,
        requiredPermissions: [PERMISSIONS.APPROVALS.CONFIGURE],
      },
    ],
  },
  {
    id: "employees",
    title: () => t("dashboards.navMain.employees.title"),
    url: "#",
    icon: IdCardIcon,
    requiredPermissions: [PERMISSIONS.EMPLOYEES.READ],
    items: [
      {
        id: "employees-list",
        title: () => t("dashboards.navMain.employees.list"),
        url: ROUTES.EMPLOYEES,
        requiredPermissions: [PERMISSIONS.EMPLOYEES.READ],
      },
      {
        id: "employees-new",
        title: () => t("dashboards.navMain.employees.add"),
        url: ROUTES.EMPLOYEE_NEW,
        requiredPermissions: [PERMISSIONS.EMPLOYEES.MANAGE],
      },
      {
        id: "employees-import",
        title: () => t("dashboards.navMain.employees.import"),
        url: "/imports/employees",
        requiredPermissions: [PERMISSIONS.EMPLOYEES.MANAGE],
      },
      {
        id: "employees-due",
        title: () => t("dashboards.navMain.employees.due"),
        url: ROUTES.EMPLOYEE_DUE,
        requiredPermissions: [PERMISSIONS.EMPLOYEES.READ],
      },
      {
        id: "employees-approvals",
        title: () => t("dashboards.navMain.employees.approvals"),
        url: ROUTES.EMPLOYEE_APPROVALS,
        requiredPermissions: [PERMISSIONS.EMPLOYEES.READ],
      },
    ],
  },
  {
    id: "contracts",
    title: () => t("dashboards.navMain.contracts.title"),
    url: "#",
    icon: FileSignatureIcon,
    requiredPermissions: [PERMISSIONS.CONTRACTS.READ],
    items: [
      {
        id: "contracts-list",
        title: () => t("dashboards.navMain.contracts.list"),
        url: ROUTES.CONTRACTS,
        requiredPermissions: [PERMISSIONS.CONTRACTS.READ],
      },
      {
        id: "contracts-awaiting",
        title: () => t("dashboards.navMain.contracts.awaiting"),
        url: `${ROUTES.CONTRACTS}?view=awaiting`,
        requiredPermissions: [PERMISSIONS.CONTRACTS.READ],
      },
      {
        id: "contracts-expiring",
        title: () => t("dashboards.navMain.contracts.expiring"),
        url: `${ROUTES.CONTRACTS}?view=expiring`,
        requiredPermissions: [PERMISSIONS.CONTRACTS.READ],
      },
    ],
  },
  {
    id: "leave",
    title: () => t("dashboards.navMain.leave.title"),
    url: "#",
    icon: PlaneIcon,
    requiredPermissions: [PERMISSIONS.LEAVE.READ],
    items: [
      {
        id: "leave-requests",
        title: () => t("dashboards.navMain.leave.requests"),
        url: ROUTES.LEAVE,
        requiredPermissions: [PERMISSIONS.LEAVE.READ],
      },
      {
        id: "leave-awaiting",
        title: () => t("dashboards.navMain.leave.awaiting"),
        url: `${ROUTES.LEAVE}?view=awaiting`,
        requiredPermissions: [PERMISSIONS.LEAVE.APPROVE],
      },
      {
        id: "leave-calendar",
        title: () => t("dashboards.navMain.leave.calendar"),
        url: ROUTES.LEAVE_CALENDAR,
        requiredPermissions: [PERMISSIONS.LEAVE.READ],
      },
      {
        id: "leave-balances",
        title: () => t("dashboards.navMain.leave.balances"),
        url: ROUTES.LEAVE_BALANCES,
        requiredPermissions: [PERMISSIONS.LEAVE.READ],
      },
      {
        id: "leave-types",
        title: () => t("dashboards.navMain.leave.types"),
        url: ROUTES.LEAVE_TYPES,
        requiredPermissions: [PERMISSIONS.LEAVE.READ],
      },
      {
        id: "leave-fares",
        title: () => t("dashboards.navMain.leave.fares"),
        url: ROUTES.LEAVE_FARES,
        requiredPermissions: [PERMISSIONS.LEAVE.READ],
      },
    ],
  },
  {
    id: "shifts",
    title: () => t("dashboards.navMain.shifts.title"),
    url: "#",
    icon: CalendarClockIcon,
    requiredPermissions: [PERMISSIONS.SHIFTS.READ],
    items: [
      {
        id: "shift-rosters",
        title: () => t("dashboards.navMain.shifts.rosters"),
        url: ROUTES.SHIFT_ROSTERS,
        requiredPermissions: [PERMISSIONS.SHIFTS.READ],
      },
      {
        id: "shift-swaps",
        title: () => t("dashboards.navMain.shifts.swaps"),
        url: ROUTES.SHIFT_SWAPS,
        requiredPermissions: [PERMISSIONS.SHIFTS.READ],
      },
      {
        id: "shift-swaps-awaiting",
        title: () => t("dashboards.navMain.shifts.awaiting"),
        url: `${ROUTES.SHIFT_SWAPS}?view=awaiting`,
        requiredPermissions: [PERMISSIONS.SHIFTS.APPROVE],
      },
      {
        id: "shift-setup",
        title: () => t("dashboards.navMain.shifts.setup"),
        url: ROUTES.SHIFT_SETUP,
        requiredPermissions: [PERMISSIONS.SHIFTS.READ],
      },
    ],
  },
  {
    id: "attendance",
    title: () => t("dashboards.navMain.attendance.title"),
    url: "#",
    icon: TimerIcon,
    requiredPermissions: [PERMISSIONS.ATTENDANCE.READ],
    items: [
      {
        id: "attendance-register",
        title: () => t("dashboards.navMain.attendance.register"),
        url: ROUTES.ATTENDANCE,
        requiredPermissions: [PERMISSIONS.ATTENDANCE.READ],
      },
      {
        id: "attendance-corrections",
        title: () => t("dashboards.navMain.attendance.corrections"),
        url: ROUTES.ATTENDANCE_CORRECTIONS,
        requiredPermissions: [PERMISSIONS.ATTENDANCE.READ],
      },
      {
        id: "attendance-overtime",
        title: () => t("dashboards.navMain.attendance.overtime"),
        url: ROUTES.ATTENDANCE_OVERTIME,
        requiredPermissions: [PERMISSIONS.ATTENDANCE.READ],
      },
      {
        id: "attendance-awaiting",
        title: () => t("dashboards.navMain.attendance.awaiting"),
        url: `${ROUTES.ATTENDANCE_OVERTIME}?view=awaiting`,
        requiredPermissions: [PERMISSIONS.ATTENDANCE.APPROVE],
      },
    ],
  },
  {
    id: "exits",
    title: () => t("dashboards.navMain.exits.title"),
    url: "#",
    icon: LogOutIcon,
    requiredPermissions: [PERMISSIONS.EXITS.READ],
    items: [
      {
        id: "exits-open",
        title: () => t("dashboards.navMain.exits.open"),
        url: ROUTES.EXITS,
        requiredPermissions: [PERMISSIONS.EXITS.READ],
      },
      {
        id: "exits-awaiting",
        title: () => t("dashboards.navMain.exits.awaiting"),
        url: `${ROUTES.EXITS}?view=awaiting`,
        requiredPermissions: [PERMISSIONS.EXITS.APPROVE],
      },
      {
        id: "exits-all",
        title: () => t("dashboards.navMain.exits.all"),
        url: `${ROUTES.EXITS}?view=all`,
        requiredPermissions: [PERMISSIONS.EXITS.READ],
      },
    ],
  },
  {
    id: "payroll",
    title: () => t("dashboards.navMain.payroll.title"),
    url: "#",
    icon: WalletIcon,
    requiredPermissions: [PERMISSIONS.PAYROLL.READ],
    items: [
      {
        id: "payroll-runs",
        title: () => t("dashboards.navMain.payroll.runs"),
        url: ROUTES.PAY_RUNS,
        requiredPermissions: [PERMISSIONS.PAYROLL.READ],
      },
      {
        id: "payroll-register",
        title: () => t("dashboards.navMain.payroll.register"),
        url: ROUTES.PAY_REGISTER,
        requiredPermissions: [PERMISSIONS.PAYROLL.READ],
      },
      {
        id: "payroll-components",
        title: () => t("dashboards.navMain.payroll.components"),
        url: ROUTES.PAY_COMPONENTS,
        requiredPermissions: [PERMISSIONS.PAYROLL.READ],
      },
    ],
  },
  {
    id: "imports",
    title: () => t("dashboards.navMain.imports.title"),
    url: "#",
    icon: FileSpreadsheetIcon,
    items: [
      {
        id: "imports-employees",
        title: () => t("dashboards.navMain.imports.employees"),
        url: "/imports/employees",
        requiredPermissions: [PERMISSIONS.EMPLOYEES.MANAGE],
      },
      {
        id: "imports-leave-balances",
        title: () => t("dashboards.navMain.imports.leave_balances"),
        url: "/imports/leave-balances",
        requiredPermissions: [PERMISSIONS.LEAVE.MANAGE],
      },
      {
        id: "imports-salary-records",
        title: () => t("dashboards.navMain.imports.salary_records"),
        url: "/imports/salary-records",
        requiredPermissions: [PERMISSIONS.CONTRACTS.MANAGE],
      },
      {
        id: "imports-pay-items",
        title: () => t("dashboards.navMain.imports.pay_items"),
        url: "/imports/pay-items",
        requiredPermissions: [PERMISSIONS.PAYROLL.MANAGE],
      },
    ],
  },
  {
    id: "organisation",
    title: () => t("dashboards.navMain.organisation.title"),
    url: "#",
    icon: Building2Icon,
    requiredPermissions: [PERMISSIONS.ORGANISATION.READ],
    items: [
      {
        id: "organisation-structure",
        title: () => t("dashboards.navMain.organisation.structure"),
        url: ROUTES.ORGANISATION,
        requiredPermissions: [PERMISSIONS.ORGANISATION.READ],
      },
      {
        id: "organisation-positions",
        title: () => t("dashboards.navMain.organisation.positions"),
        url: `${ROUTES.ORGANISATION}?tab=positions`,
        requiredPermissions: [PERMISSIONS.ORGANISATION.READ],
      },
      {
        id: "organisation-cost-centres",
        title: () => t("dashboards.navMain.organisation.cost_centres"),
        url: `${ROUTES.ORGANISATION}?tab=cost-centres`,
        requiredPermissions: [PERMISSIONS.ORGANISATION.READ],
      },
      {
        id: "organisation-work-locations",
        title: () => t("dashboards.navMain.organisation.work_locations"),
        url: `${ROUTES.ORGANISATION}?tab=work-locations`,
        requiredPermissions: [PERMISSIONS.ORGANISATION.READ],
      },
      {
        id: "organisation-cadres",
        title: () => t("dashboards.navMain.organisation.cadres"),
        url: `${ROUTES.ORGANISATION}?tab=cadres`,
        requiredPermissions: [PERMISSIONS.ORGANISATION.READ],
      },
      {
        id: "organisation-salary-scales",
        title: () => t("dashboards.navMain.organisation.salary_scales"),
        url: `${ROUTES.ORGANISATION}?tab=salary-scales`,
        requiredPermissions: [PERMISSIONS.ORGANISATION.READ],
      },
      {
        id: "organisation-calendar",
        title: () => t("dashboards.navMain.organisation.calendar"),
        url: `${ROUTES.ORGANISATION}?tab=calendar`,
        requiredPermissions: [PERMISSIONS.ORGANISATION.READ],
      },
      {
        id: "organisation-levels",
        title: () => t("dashboards.navMain.organisation.levels"),
        url: `${ROUTES.ORGANISATION}?tab=levels`,
        requiredPermissions: [PERMISSIONS.ORGANISATION.READ],
      },
    ],
  },
  {
    id: "settings",
    title: () => t("dashboards.navMain.settings.title"),
    url: "#",
    icon: Settings2Icon,
    items: [
      {
        id: "settings-account",
        title: () => t("dashboards.navMain.settings.my_account"),
        url: ROUTES.SETTINGS,
      },
      {
        id: "settings-system",
        title: () => t("dashboards.navMain.settings.system_settings"),
        url: ROUTES.SYSTEM_SETTINGS,
        requiredPermissions: [PERMISSIONS.SETTINGS.READ],
      },
    ],
  },
  {
    id: "role-permissions",
    title: () => t("dashboards.navMain.role_permissions.title"),
    url: "#",
    icon: ShieldCheckIcon,
    items: [
      {
        id: "users",
        title: () => t("dashboards.navMain.role_permissions.users"),
        url: ROUTES.USERS,
        requiredPermissions: [PERMISSIONS.USERS.READ],
      },
      {
        id: "roles",
        title: () => t("dashboards.navMain.role_permissions.roles"),
        url: ROUTES.ROLES,
        requiredPermissions: [PERMISSIONS.ROLES.READ],
      },
      {
        id: "permissions",
        title: () => t("dashboards.navMain.role_permissions.permissions"),
        url: `${ROUTES.ROLES}?tab=permissions`,
        requiredPermissions: [
          PERMISSIONS.ROLES.READ,
          PERMISSIONS.PERMISSIONS.READ,
        ],
      },
    ],
  },
]
