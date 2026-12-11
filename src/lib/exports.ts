import {
  Settings2Icon,
  ShieldCheckIcon,
  TerminalSquareIcon,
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
