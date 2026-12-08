import {
  Computer,
  FrameIcon,
  GalleryVerticalEndIcon,
  Github,
  Linkedin,
  ScrollText,
  SendIcon,
  Settings2Icon,
  TerminalSquareIcon,
  Video,
} from "lucide-react"
import { ROUTES } from "@/routes/routeConstants"
import { PERMISSIONS } from "@/lib/permissions"
import i18n from "@/config/i18n"
const t = i18n.t
export const logo = "../logo.png"
export const userImg = "../user.png"
export const APP_NAME = import.meta.env.VITE_APP_NAME as string

export const REPO_URL = "https://github.com/JayrousJr/frontend-with-react"

// Footer social links. Replace with your own before shipping a real product.
export const footerSocialLinks = [
  { name: "GitHub", url: REPO_URL, icon: Github },
  {
    name: "LinkedIn",
    url: "https://www.linkedin.com/in/joshua-jayrousjr",
    icon: Linkedin,
  },
]

// App sidebar
export const teams = [
  {
    name: "Legolas",
    logo: GalleryVerticalEndIcon,
    plan: "Enterprise",
  },
]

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
      {
        id: "dashboard-analytics",
        title: () => t("dashboards.navMain.dashboard.analytics"),
        url: ROUTES.VISITORS,
        requiredPermissions: [PERMISSIONS.ANALYTICS.READ],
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
    ],
  },
  {
    id: "newsletter",
    title: () => t("dashboards.navMain.newsletter.title"),
    url: "#",
    icon: SendIcon,
    items: [
      {
        id: "newsletter-campaigns",
        title: () => t("dashboards.navMain.newsletter.campaigns"),
        url: ROUTES.CAMPAIGNS,
        requiredPermissions: [PERMISSIONS.CAMPAIGNS.READ],
      },
      {
        id: "newsletter-subscribers",
        title: () => t("dashboards.navMain.newsletter.subscribers"),
        url: ROUTES.SUBSCRIBERS,
        requiredPermissions: [PERMISSIONS.NEWSLETTER.READ],
      },
      {
        id: "newsletter-visitors",
        title: () => t("dashboards.navMain.newsletter.visitors"),
        url: ROUTES.VISITORS,
        requiredPermissions: [PERMISSIONS.ANALYTICS.READ],
      },
    ],
  },
  {
    id: "content",
    title: () => t("dashboards.navMain.content.title"),
    url: "#",
    icon: ScrollText,
    items: [
      {
        id: "content-posts",
        title: () => t("dashboards.navMain.content.posts"),
        url: ROUTES.POSTS,
        requiredPermissions: [PERMISSIONS.CONTENT.READ],
      },
      {
        id: "content-redirects",
        title: () => t("dashboards.navMain.content.redirects"),
        url: ROUTES.REDIRECTS,
        requiredPermissions: [PERMISSIONS.SEO.MANAGE],
      },
    ],
  },
  {
    id: "role-permissions",
    title: () => t("dashboards.navMain.role_permissions.title"),
    url: "#",
    icon: Settings2Icon,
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

// Demo secondary-nav section ("Departments") — placeholder links showing the
// sidebar pattern; replace with real sections or remove.
export const navSubmain: {
  name: () => string
  url: string
  icon: any
}[] = [
  {
    name: () => t("dashboards.subMain.design"),
    url: "#",
    icon: FrameIcon,
  },
  {
    name: () => t("dashboards.subMain.software"),
    url: "#",
    icon: Computer,
  },
  {
    name: () => t("dashboards.subMain.multimedia"),
    url: "#",
    icon: Video,
  },
]
