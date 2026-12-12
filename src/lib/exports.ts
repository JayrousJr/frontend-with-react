import {
  Building2Icon,
  Settings2Icon,
  ShieldCheckIcon,
  TerminalSquareIcon,
  IdCardIcon,
} from "lucide-react"
import { ROUTES } from "@/routes/routeConstants"
import { PERMISSIONS } from "@/lib/permissions"
import i18n from "@/config/i18n"
const t = i18n.t
export const logo = "../logo.png"
export const userImg = "../user.png"

export type NavSubItem = {
  id: string
  title: () => string
  url: string
  /** Hidden from the sidebar unless the user holds every listed permission (admin bypasses). */
  requiredPermissions?: string[]
}

export type NavMainItem = {
  id: string
  title: () => string
  url: string
  icon?: any
  isActive?: boolean
  requiredPermissions?: string[]
  items?: NavSubItem[]
}

export const navMain: NavMainItem[] = [
  {
    id: "dashboard",
    title: () => t("dashboards.navMain.dashboard.title"),
    url: "#",
    icon: TerminalSquareIcon,
    isActive: true,
    items: [
      {
        id: "dashboard-home",
        title: () => t("dashboards.navMain.dashboard.home"),
        url: ROUTES.DASHBOARD,
      },
      {
        id: "dashboard-users",
        title: () => t("dashboards.navMain.dashboard.users"),
        url: ROUTES.USERS,
        requiredPermissions: [PERMISSIONS.USERS.READ],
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
