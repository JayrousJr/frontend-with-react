import { useTranslation } from "react-i18next"
import { RouteTitle } from "@/components/document-title"
import { AppSidebar } from "@/components/app-sidebar"
import LanguageSwitcher from "@/components/languageSwitcher"
import NotificationBell from "@/components/notification-bell"
import { useTheme } from "@/components/theme-provider"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { Moon, Sun } from "lucide-react"
import { Outlet, useLocation, useMatches, useNavigation } from "react-router"
import { buildCrumbs } from "@/lib/breadcrumbs"
import { getRouteTree } from "@/routes/route-tree"

const DashboardLayout = () => {
  const navigation = useNavigation()
  const { pathname } = useLocation()

  const isLoading = navigation.state === "loading"
  const { theme, setTheme } = useTheme()
  const { t } = useTranslation()
  const matches = useMatches()
  const breadcrumbs = buildCrumbs(
    pathname,
    matches,
    getRouteTree(),
    t("breadcrumbs.details")
  )
  return (
    <div className="min-h-screen">
      <div
        className={cn(
          "fixed top-0 right-0 left-0 z-50 h-0.5 bg-signal transition-opacity duration-300",
          isLoading ? "opacity-100" : "opacity-0"
        )}
      />
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="min-w-0">
          <header className="mr-4 flex h-16 shrink-0 items-center justify-between gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
            <div className="flex items-center gap-2 px-4">
              <SidebarTrigger className="-ml-1" />
              <Separator
                orientation="vertical"
                className="mr-2 data-[orientation=vertical]:h-4"
              />
              <Breadcrumb className="hidden md:flex">
                <BreadcrumbList>
                  {breadcrumbs.map((crumb, index) => (
                    <div key={crumb.href} className="flex items-center gap-2">
                      {index > 0 && <BreadcrumbSeparator />}
                      <BreadcrumbItem>
                        {index === breadcrumbs.length - 1 ? (
                          <BreadcrumbPage className="block max-w-64 truncate">
                            {crumb.label}
                          </BreadcrumbPage>
                        ) : (
                          <BreadcrumbLink
                            href={crumb.href}
                            className="block max-w-48 truncate"
                          >
                            {crumb.label}
                          </BreadcrumbLink>
                        )}
                      </BreadcrumbItem>
                    </div>
                  ))}
                </BreadcrumbList>
              </Breadcrumb>
            </div>
            <div className="flex items-center gap-1 sm:gap-2">
              <NotificationBell />
              <LanguageSwitcher />
              <Button
                variant="outline"
                size="icon"
                onClick={() => setTheme(theme == "light" ? "dark" : "light")}
                className="cursor-pointer"
              >
                <Sun className="h-[1.2rem] w-[1.2rem] scale-0 rotate-0 transition-all dark:scale-100 dark:-rotate-90" />
                <Moon className="absolute h-[1.2rem] w-[1.2rem] scale-100 rotate-90 transition-all dark:scale-0 dark:rotate-0" />
                <span className="sr-only">{t("nav.toggle_theme")}</span>
              </Button>
            </div>
          </header>
          <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 pt-0">
            <RouteTitle />
            <Outlet />
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  )
}

export default DashboardLayout
