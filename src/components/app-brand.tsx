import { Link } from "react-router"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useSettings } from "@/context/settings-context"
import { logo } from "@/lib/exports"
import { ROUTES } from "@/routes/routeConstants"

/** The organisation's name from settings, at the top of the sidebar. */
export function AppBrand() {
  const { settings } = useSettings()
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton size="lg" asChild>
          <Link to={ROUTES.DASHBOARD}>
            <div className="bg-ransparent flex aspect-square size-6 items-center justify-center rounded-lg">
              <img src={logo} alt="" className="size-" />
            </div>
            <span className="truncate font-medium">{settings.appName}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
