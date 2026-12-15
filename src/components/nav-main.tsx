import * as React from "react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import { navMain, type NavMainItem } from "@/lib/exports"
import { useAuth } from "@/context/auth-context"
import { matchScore } from "@/lib/nav-match"
import { hasEveryPermission } from "@/lib/permissions"
import { ChevronRightIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Link, useLocation } from "react-router"

export function NavMain() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { pathname, search } = useLocation()

  // Hide entries the user has no permission for (admin bypasses, mirroring
  // the backend guard). A group with all of its children hidden disappears.
  const visibleNav = navMain
    .map((item): NavMainItem => {
      const items = item.items?.filter((subItem) =>
        hasEveryPermission(user, subItem.requiredPermissions ?? [])
      )
      return { ...item, items }
    })
    .filter(
      (item) =>
        (!item.requiresEmployee || Boolean(user?.employeeUniqueId)) &&
        hasEveryPermission(user, item.requiredPermissions ?? []) &&
        (!item.items || item.items.length > 0)
    )

  // Exactly one link is current: the best match across the whole menu.
  let activeId: string | null = null
  let best = -1
  for (const item of visibleNav) {
    const links = item.items ?? [{ id: item.id, url: item.url }]
    for (const subItem of links) {
      const score = matchScore(subItem.url, pathname, search)
      if (score > best) {
        best = score
        activeId = subItem.id
      }
    }
  }

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{t("dashboards.navMain.title")}</SidebarGroupLabel>
      <SidebarMenu>
        {visibleNav.map((item) =>
          item.items ? (
            <NavGroup key={item.id} item={item} activeId={activeId} />
          ) : (
            <NavLink key={item.id} item={item} active={item.id === activeId} />
          )
        )}
      </SidebarMenu>
    </SidebarGroup>
  )
}

function NavLink({ item, active }: { item: NavMainItem; active: boolean }) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        tooltip={item.title()}
        isActive={active}
        className="data-active:bg-primary data-active:font-medium data-active:text-primary-foreground data-active:hover:bg-primary/90 data-active:hover:text-primary-foreground"
      >
        <Link to={item.url} aria-current={active ? "page" : undefined}>
          <item.icon />
          <span>{item.title()}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function NavGroup({
  item,
  activeId,
}: {
  item: NavMainItem
  activeId: string | null
}) {
  const containsActive = item.items?.some((s) => s.id === activeId) ?? false
  const [open, setOpen] = React.useState(item.isActive || containsActive)

  // Navigating into a closed group opens it, so the current page shows.
  const [wasActive, setWasActive] = React.useState(containsActive)
  if (containsActive !== wasActive) {
    setWasActive(containsActive)
    if (containsActive) setOpen(true)
  }

  return (
    <Collapsible
      asChild
      open={open}
      onOpenChange={setOpen}
      className="group/collapsible"
    >
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton
            tooltip={item.title()}
            isActive={containsActive}
            className="data-active:bg-transparent data-active:text-primary group-data-[collapsible=icon]:data-active:bg-primary group-data-[collapsible=icon]:data-active:text-primary-foreground data-active:hover:bg-sidebar-accent"
          >
            <item.icon />
            <span>{item.title()}</span>
            <ChevronRightIcon className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {item.items?.map((subItem) => {
              const active = subItem.id === activeId
              return (
                <SidebarMenuSubItem key={subItem.id}>
                  <SidebarMenuSubButton
                    asChild
                    isActive={active}
                    className="data-active:bg-primary data-active:font-medium data-active:text-primary-foreground data-active:hover:bg-primary/90 data-active:hover:text-primary-foreground"
                  >
                    <Link
                      to={subItem.url}
                      aria-current={active ? "page" : undefined}
                    >
                      <span>{subItem.title()}</span>
                    </Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              )
            })}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}
