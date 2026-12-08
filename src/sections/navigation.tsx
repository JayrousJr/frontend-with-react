import { useState } from "react"
import { Link, NavLink, useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import { LayoutDashboard, LogOut, MenuIcon, Moon, Sun } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import LanguageSwitcher from "@/components/languageSwitcher"
import { useTheme } from "@/components/theme-provider"
import { useAuth, type User } from "@/context/auth-context"
import { useAuthenticatedImage } from "@/hooks/use-authenticated-image"
import { APP_NAME, REPO_URL, logo } from "@/lib/exports"
import { cn } from "@/lib/utils"
import { ROUTES } from "@/routes/routeConstants"

function useNavLinks() {
  const { t } = useTranslation()
  return [
    { label: t("nav.blog"), to: ROUTES.BLOG, external: false },
    { label: t("nav.github"), to: REPO_URL, external: true },
  ]
}

export default function Navigation() {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()
  const { setTheme, theme } = useTheme()
  const { t } = useTranslation()
  const links = useNavLinks()

  async function handleLogout() {
    await logout()
    navigate(ROUTES.HOME, { replace: true })
  }

  return (
    <header className="sticky top-0 z-50 border-b bg-background/90 backdrop-blur supports-backdrop-filter:bg-background/75">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-8">
          <Link to={ROUTES.HOME} className="flex items-center gap-2">
            <img src={logo} alt="" className="size-7" />
            <span className="font-mono text-sm font-semibold tracking-tight">
              {APP_NAME}
            </span>
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            {links.map((link) =>
              link.external ? (
                <a
                  key={link.to}
                  href={link.to}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {link.label}
                </a>
              ) : (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) =>
                    cn(
                      "text-sm transition-colors hover:text-foreground",
                      isActive ? "text-foreground" : "text-muted-foreground"
                    )
                  }
                >
                  {link.label}
                </NavLink>
              )
            )}
          </nav>
        </div>

        <div className="flex items-center gap-1.5">
          <LanguageSwitcher />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            className="relative"
          >
            <Sun className="size-[1.1rem] scale-0 rotate-0 transition-all dark:scale-100 dark:-rotate-90" />
            <Moon className="absolute size-[1.1rem] scale-100 rotate-90 transition-all dark:scale-0 dark:rotate-0" />
            <span className="sr-only">{t("nav.toggle_theme")}</span>
          </Button>

          {isAuthenticated && user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="ml-1 hidden rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:flex"
                  aria-label={t("profile.account")}
                >
                  <UserAvatar user={user} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <p className="text-sm leading-none font-medium">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {user.email}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate(ROUTES.DASHBOARD)}>
                  <LayoutDashboard />
                  {t("profile.dashboard")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                  <LogOut />
                  {t("profile.logout")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="ml-1 hidden items-center gap-1.5 md:flex">
              <Button variant="ghost" size="sm" asChild>
                <Link to={ROUTES.LOGIN}>{t("auth.login")}</Link>
              </Button>
              <Button size="sm" asChild>
                <Link to={ROUTES.REGISTER}>{t("auth.signup")}</Link>
              </Button>
            </div>
          )}
          <MobileMenu />
        </div>
      </div>
    </header>
  )
}

function MobileMenu() {
  const [open, setOpen] = useState(false)
  const { t } = useTranslation()
  const { isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()
  const links = useNavLinks()
  const close = () => setOpen(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button size="icon" variant="ghost" className="md:hidden">
          <MenuIcon className="size-5" />
          <span className="sr-only">{t("nav.open_menu")}</span>
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full gap-0 sm:max-w-sm">
        <div className="flex h-14 items-center border-b px-4">
          <SheetTitle className="text-sm">{APP_NAME}</SheetTitle>
        </div>
        <nav className="flex flex-col p-2">
          {links.map((link) =>
            link.external ? (
              <a
                key={link.to}
                href={link.to}
                target="_blank"
                rel="noreferrer"
                onClick={close}
                className="rounded-md px-3 py-2.5 text-sm hover:bg-accent"
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.to}
                to={link.to}
                onClick={close}
                className="rounded-md px-3 py-2.5 text-sm hover:bg-accent"
              >
                {link.label}
              </Link>
            )
          )}
        </nav>
        <div className="mt-auto flex flex-col gap-2 border-t p-4">
          {isAuthenticated ? (
            <>
              <Button asChild onClick={close}>
                <Link to={ROUTES.DASHBOARD}>{t("profile.dashboard")}</Link>
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  close()
                  await logout()
                  navigate(ROUTES.HOME, { replace: true })
                }}
              >
                {t("profile.logout")}
              </Button>
            </>
          ) : (
            <>
              <Button asChild onClick={close}>
                <Link to={ROUTES.REGISTER}>{t("auth.signup")}</Link>
              </Button>
              <Button variant="outline" asChild onClick={close}>
                <Link to={ROUTES.LOGIN}>{t("auth.login")}</Link>
              </Button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function UserAvatar({ user }: { user: User }) {
  const initials =
    `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase()
  const src = useAuthenticatedImage(user.avatar)

  return (
    <Avatar className="size-8 text-xs">
      <AvatarImage src={src ?? undefined} alt={user.firstName} />
      <AvatarFallback className="bg-primary font-medium text-primary-foreground">
        {initials || "?"}
      </AvatarFallback>
    </Avatar>
  )
}
