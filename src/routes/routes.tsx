import type { ComponentType } from "react"
import LoadingPage from "@/components/loading-page"
import { useAuth } from "@/context/auth-context"
import AuthLayout from "@/layouts/auth-layout"
import DashboardLayout from "@/layouts/dashboard-layout"
import { createBrowserRouter, Navigate } from "react-router"
import { ROUTES, AUTH_ROUTES } from "./routeConstants"
import ProtectedRoute from "./protected-route"
import PublicOnlyRoute from "./public-only-route"
import PermissionRoute from "./permission-route"
import RouterErrorBoundary from "./router-error-boundary"
import { fetchUser, fetchUsers } from "@/services/users"
import { PERMISSIONS } from "@/lib/permissions"
import { fetchSettings } from "@/services/settings"
import { withSession } from "@/services/session"
import { organisationLoader } from "@/pages/dashboard/organisation/loader"
import {
  employeeFormLoader,
  employeeLoader,
  employeesLoader,
  type EmployeeData,
  type EmployeeFormData,
} from "@/pages/dashboard/employees/loader"
import i18n from "@/config/i18n"

async function lazyPage(importFn: () => Promise<{ default: ComponentType }>) {
  const mod = await importFn()
  return { Component: mod.default }
}

/** The root sends people to their dashboard, or to sign in. */
// eslint-disable-next-line react-refresh/only-export-components
function RootIndex() {
  const { isLoading, isAuthenticated } = useAuth()
  if (isLoading) return <LoadingPage />
  return (
    <Navigate to={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN} replace />
  )
}

export const routes = createBrowserRouter([
  {
    index: true,
    Component: RootIndex,
    errorElement: <RouterErrorBoundary />,
  },

  /** OAuth landing — outside PublicOnlyRoute: it starts unauthenticated and
   *  becomes authenticated mid-page while trading the fragment tokens. */
  {
    path: ROUTES.OAUTH_CALLBACK,
    errorElement: <RouterErrorBoundary />,
    lazy: () => lazyPage(() => import("@/pages/auth/oauth-callback")),
  },

  /** Auth routes — blocked for authenticated users */
  {
    path: "auth",
    Component: PublicOnlyRoute,
    errorElement: <RouterErrorBoundary />,
    children: [
      {
        Component: AuthLayout,
        children: [
          {
            path: AUTH_ROUTES.LOGIN,
            lazy: () => lazyPage(() => import("@/pages/auth/login")),
          },
          {
            path: AUTH_ROUTES.REGISTER,
            lazy: () => lazyPage(() => import("@/pages/auth/register")),
          },
          {
            path: AUTH_ROUTES.FORGOT_PASSWORD,
            lazy: async () => {
              const { default: Component, action } =
                await import("@/pages/auth/forgot-password")
              return { Component, action }
            },
          },
          {
            path: AUTH_ROUTES.RESET_PASSWORD,
            lazy: async () => {
              const { default: Component, action } =
                await import("@/pages/auth/reset-password")
              return { Component, action }
            },
          },
        ],
      },
    ],
  },

  /** Protected routes (auth required) */
  {
    Component: ProtectedRoute,
    errorElement: <RouterErrorBoundary />,
    children: [
      {
        Component: DashboardLayout,
        children: [
          {
            path: ROUTES.DASHBOARD,
            lazy: () => lazyPage(() => import("@/pages/dashboard/dashboard")),
          },
          {
            path: ROUTES.SETTINGS,
            lazy: () =>
              lazyPage(() => import("@/pages/dashboard/settings/settings")),
          },

          /** Permission-gated: user management (backend requires users.read) */
          {
            element: (
              <PermissionRoute requiredPermissions={[PERMISSIONS.USERS.READ]} />
            ),
            children: [
              {
                path: ROUTES.USERS,
                loader: withSession(async ({ request }) => {
                  const params = new URL(request.url).searchParams
                  const page = Number(params.get("page") ?? "1")
                  const limit = Number(params.get("limit") ?? "10")
                  const status = params.get("status")
                  return {
                    users: await fetchUsers(
                      { page, limit },
                      {
                        email: params.get("q") || undefined,
                        role: params.get("role") || undefined,
                        isActive: status ? status === "active" : undefined,
                      }
                    ),
                  }
                }),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/users/users")),
              },
              {
                path: ROUTES.USER_DETAILS,
                loader: withSession(async ({ params }) => ({
                  user: await fetchUser(params.uniqueId!),
                })),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/users/user-details")
                  ),
              },
            ],
          },

          /** Organisation structure (backend requires organisation.read) */
          {
            element: (
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.ORGANISATION.READ]}
              />
            ),
            children: [
              {
                path: ROUTES.ORGANISATION,
                handle: {
                  title: () => i18n.t("organisation.title"),
                },
                loader: withSession(organisationLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/organisation/organisation")
                  ),
              },
            ],
          },

          /** Employees (backend requires employees.read; changes need employees.manage) */
          {
            element: (
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.EMPLOYEES.READ]}
              />
            ),
            children: [
              {
                path: ROUTES.EMPLOYEES,
                handle: { title: () => i18n.t("employees.title") },
                loader: withSession(employeesLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/employees/employees")
                  ),
              },
              {
                path: ROUTES.EMPLOYEE_DETAILS,
                handle: {
                  title: (data: unknown) =>
                    (data as EmployeeData | undefined)?.employee.fullName,
                },
                loader: withSession(employeeLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/employees/employee-details")
                  ),
              },
              {
                element: (
                  <PermissionRoute
                    requiredPermissions={[PERMISSIONS.EMPLOYEES.MANAGE]}
                  />
                ),
                children: [
                  {
                    path: ROUTES.EMPLOYEE_NEW,
                    handle: { title: () => i18n.t("employees.add") },
                    loader: withSession(employeeFormLoader),
                    lazy: () =>
                      lazyPage(
                        () =>
                          import("@/pages/dashboard/employees/employee-form")
                      ),
                  },
                  {
                    path: ROUTES.EMPLOYEE_EDIT,
                    handle: {
                      title: (data: unknown) =>
                        (data as EmployeeFormData | undefined)?.record?.employee
                          .fullName,
                    },
                    loader: withSession(employeeFormLoader),
                    lazy: () =>
                      lazyPage(
                        () =>
                          import("@/pages/dashboard/employees/employee-form")
                      ),
                  },
                ],
              },
            ],
          },

          /** Permission-gated: role management (backend requires roles.read) */
          {
            element: (
              <PermissionRoute requiredPermissions={[PERMISSIONS.ROLES.READ]} />
            ),
            children: [
              {
                path: ROUTES.ROLES,
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/roles/roles")),
              },
            ],
          },

          /** Permission-gated: system settings (backend requires settings.read) */
          {
            element: (
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.SETTINGS.READ]}
              />
            ),
            children: [
              {
                path: ROUTES.SYSTEM_SETTINGS,
                handle: {
                  title: () =>
                    i18n.t("dashboards.navMain.settings.system_settings"),
                },
                loader: withSession(() => fetchSettings()),
                lazy: () =>
                  lazyPage(
                    () =>
                      import("@/pages/dashboard/system-settings/system-settings")
                  ),
              },
            ],
          },
        ],
      },
    ],
  },

  /** Error pages */
  {
    path: ROUTES.NOT_FOUND,
    lazy: () => lazyPage(() => import("@/pages/errors/not-found")),
  },
  {
    path: ROUTES.FORBIDDEN,
    lazy: () => lazyPage(() => import("@/pages/errors/forbidden")),
  },

  /** Catch 404 */
  {
    path: "*",
    element: <Navigate to={ROUTES.NOT_FOUND} replace />,
  },
])
