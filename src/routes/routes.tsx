import type { ComponentType } from "react"
import LoadingPage from "@/components/loading-page"
import { useAuth } from "@/context/auth-context"
import AuthLayout from "@/layouts/auth-layout"
import DashboardLayout from "@/layouts/dashboard-layout"
import { createBrowserRouter, Navigate } from "react-router"
import { setRouteTree } from "./route-tree"
import { ROUTES, AUTH_ROUTES } from "./routeConstants"
import ProtectedRoute from "./protected-route"
import PublicOnlyRoute from "./public-only-route"
import EmployeeRoute from "@/routes/employee-route"
import PermissionRoute from "./permission-route"
import RouterErrorBoundary from "./router-error-boundary"
import { fetchUser, fetchUsers } from "@/services/users"
import { PERMISSIONS } from "@/lib/permissions"
import { fetchSettings } from "@/services/settings"
import { withSession } from "@/services/session"
import {
  organisationLoader,
  salaryScaleLoader,
} from "@/pages/dashboard/organisation/loader"
import type { SalaryScaleDetail } from "@/services/salary-scales"
import {
  approvalsLoader,
  dueLoader,
  employeeFormLoader,
  employeeLoader,
  employeesLoader,
  type EmployeeData,
  type EmployeeFormData,
} from "@/pages/dashboard/employees/loader"
import {
  contractFormLoader,
  contractLoader,
  contractsLoader,
  type ContractFormData,
} from "@/pages/dashboard/contracts/loader"
import type { ContractDetail } from "@/services/contracts"
import {
  certificateLoader,
  exitFormLoader,
  exitLoader,
  exitsLoader,
  type ExitFormData,
} from "@/pages/dashboard/exits/loader"
import type { ExitData } from "@/pages/dashboard/exits/loader"
import {
  leaveBalancesLoader,
  leaveCalendarLoader,
  leaveFaresLoader,
  leaveRequestLoader,
  leaveRequestsLoader,
  leaveTypeLoader,
  leaveTypesLoader,
} from "@/pages/dashboard/leave/loader"
import type { LeaveRequest, LeaveType } from "@/services/leave"
import { flowsLoader, inboxLoader } from "@/pages/dashboard/approvals/loader"
import {
  importLoader,
  importsLoader,
  type ImportData,
} from "@/pages/dashboard/imports/loader"
import {
  rosterLoader,
  rostersLoader,
  shiftSetupLoader,
  swapsLoader,
  type RosterData,
} from "@/pages/dashboard/shifts/loader"
import {
  attendanceLoader,
  correctionsLoader,
  employeeAttendanceLoader,
  overtimeLoader,
  type EmployeeAttendanceData,
} from "@/pages/dashboard/attendance/loader"
import {
  myLeaveLoader,
  myPayslipsLoader,
  myProfileLoader,
  myRequestsLoader,
  myRosterLoader,
} from "@/pages/dashboard/me/loader"
import {
  payComponentLoader,
  payComponentsLoader,
  payRegisterLoader,
  payRunLoader,
  payRunsLoader,
  payslipLoader,
} from "@/pages/dashboard/payroll/loader"
import type { PayComponentDetail } from "@/services/payroll"
import type { PayRunDetail, PayslipDetail } from "@/services/payruns"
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
          /** Self-service: the signed-in employee's own record (no permission) */
          {
            element: <EmployeeRoute />,
            children: [
              {
                path: ROUTES.MY_PROFILE,
                handle: { title: () => i18n.t("me.profile.title") },
                loader: withSession(myProfileLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/me/my-profile")),
              },
              {
                path: ROUTES.MY_LEAVE,
                handle: { title: () => i18n.t("me.leave.title") },
                loader: withSession(myLeaveLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/me/my-leave")),
              },
              {
                path: ROUTES.MY_PAYSLIPS,
                handle: { title: () => i18n.t("me.payslips.title") },
                loader: withSession(myPayslipsLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/me/my-payslips")),
              },
              {
                path: ROUTES.MY_REQUESTS,
                handle: { title: () => i18n.t("me.requests.title") },
                loader: withSession(myRequestsLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/me/my-requests")),
              },
              {
                path: ROUTES.MY_ROSTER,
                handle: { title: () => i18n.t("me.roster.title") },
                loader: withSession(myRosterLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/me/my-roster")),
              },
            ],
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
              {
                path: ROUTES.SALARY_SCALE_DETAILS,
                handle: {
                  title: (data: unknown) =>
                    (data as SalaryScaleDetail | undefined)?.name,
                },
                loader: withSession(salaryScaleLoader),
                lazy: () =>
                  lazyPage(
                    () =>
                      import("@/pages/dashboard/organisation/salary-scale-details")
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
                path: ROUTES.EMPLOYEE_APPROVALS,
                handle: { title: () => i18n.t("employees.approvals.title") },
                loader: withSession(approvalsLoader),
                lazy: () =>
                  lazyPage(
                    () =>
                      import("@/pages/dashboard/employees/employee-approvals")
                  ),
              },
              {
                path: ROUTES.EMPLOYEE_DUE,
                handle: { title: () => i18n.t("employees.due.title") },
                loader: withSession(dueLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/employees/employee-due")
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

          /** Contracts (backend requires contracts.read; drafting needs contracts.manage) */
          {
            element: (
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.CONTRACTS.READ]}
              />
            ),
            children: [
              {
                path: ROUTES.CONTRACTS,
                handle: { title: () => i18n.t("contracts.title") },
                loader: withSession(contractsLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/contracts/contracts")
                  ),
              },
              {
                element: (
                  <PermissionRoute
                    requiredPermissions={[
                      PERMISSIONS.CONTRACTS.MANAGE,
                      PERMISSIONS.EMPLOYEES.READ,
                    ]}
                  />
                ),
                children: [
                  {
                    path: ROUTES.CONTRACT_NEW,
                    handle: { title: () => i18n.t("contracts.form.new_title") },
                    loader: withSession(contractFormLoader),
                    lazy: () =>
                      lazyPage(
                        () =>
                          import("@/pages/dashboard/contracts/contract-form")
                      ),
                  },
                  {
                    path: ROUTES.CONTRACT_EDIT,
                    handle: {
                      title: (data: unknown) =>
                        (data as ContractFormData | undefined)?.contract
                          ?.contractNumber,
                    },
                    loader: withSession(contractFormLoader),
                    lazy: () =>
                      lazyPage(
                        () =>
                          import("@/pages/dashboard/contracts/contract-form")
                      ),
                  },
                ],
              },
              {
                path: ROUTES.CONTRACT_DETAILS,
                handle: {
                  title: (data: unknown) =>
                    (data as ContractDetail | undefined)?.contractNumber,
                },
                loader: withSession(contractLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/contracts/contract-details")
                  ),
              },
            ],
          },

          /** Payroll (backend requires payroll.read; changes need payroll.manage) */
          {
            element: (
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.PAYROLL.READ]}
              />
            ),
            children: [
              {
                path: ROUTES.PAY_REGISTER,
                handle: { title: () => i18n.t("payroll.register.title") },
                loader: withSession(payRegisterLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/payroll/pay-register")
                  ),
              },
              {
                path: ROUTES.PAY_COMPONENTS,
                handle: { title: () => i18n.t("payroll.components.title") },
                loader: withSession(payComponentsLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/payroll/pay-components")
                  ),
              },
              {
                path: ROUTES.PAY_COMPONENT_DETAILS,
                handle: {
                  title: (data: unknown) =>
                    (data as PayComponentDetail | undefined)?.name,
                },
                loader: withSession(payComponentLoader),
                lazy: () =>
                  lazyPage(
                    () =>
                      import("@/pages/dashboard/payroll/pay-component-details")
                  ),
              },
              {
                path: ROUTES.PAY_RUNS,
                handle: { title: () => i18n.t("payroll.runs.title") },
                loader: withSession(payRunsLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/payroll/pay-runs")),
              },
              {
                path: ROUTES.PAY_RUN_DETAILS,
                handle: {
                  title: (data: unknown) =>
                    (data as PayRunDetail | undefined)?.runNumber,
                },
                loader: withSession(payRunLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/payroll/pay-run-details")
                  ),
              },
              {
                path: ROUTES.PAYSLIP,
                handle: {
                  title: (data: unknown) =>
                    (data as PayslipDetail | undefined)?.employeeName,
                },
                loader: withSession(payslipLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/payroll/payslip")),
              },
            ],
          },

          /** Leave (backend requires leave.read; recording needs leave.manage) */
          {
            element: (
              <PermissionRoute requiredPermissions={[PERMISSIONS.LEAVE.READ]} />
            ),
            children: [
              {
                path: ROUTES.LEAVE,
                handle: { title: () => i18n.t("leave.title") },
                loader: withSession(leaveRequestsLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/leave/leave-requests")
                  ),
              },
              {
                path: ROUTES.LEAVE_CALENDAR,
                handle: { title: () => i18n.t("leave.calendar.title") },
                loader: withSession(leaveCalendarLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/leave/leave-calendar")
                  ),
              },
              {
                path: ROUTES.LEAVE_BALANCES,
                handle: { title: () => i18n.t("leave.balances.title") },
                loader: withSession(leaveBalancesLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/leave/leave-balances")
                  ),
              },
              {
                path: ROUTES.LEAVE_TYPES,
                handle: { title: () => i18n.t("leave.types.title") },
                loader: withSession(leaveTypesLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/leave/leave-types")),
              },
              {
                path: ROUTES.LEAVE_FARES,
                handle: { title: () => i18n.t("leave.fares.title") },
                loader: withSession(leaveFaresLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/leave/leave-fares")),
              },
              {
                path: ROUTES.LEAVE_TYPE,
                handle: {
                  title: (data: unknown) =>
                    (data as LeaveType | undefined)?.name,
                },
                loader: withSession(leaveTypeLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/leave/leave-type")),
              },
              {
                path: ROUTES.LEAVE_DETAILS,
                handle: {
                  title: (data: unknown) =>
                    (data as LeaveRequest | undefined)?.number,
                },
                loader: withSession(leaveRequestLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/leave/leave-request")
                  ),
              },
            ],
          },

          /** Approvals: anyone's inbox; setting flows up needs approvals.configure */
          {
            path: ROUTES.APPROVALS,
            handle: { title: () => i18n.t("approvals.inbox.title") },
            loader: withSession(inboxLoader),
            lazy: () =>
              lazyPage(() => import("@/pages/dashboard/approvals/inbox")),
          },
          {
            element: (
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.APPROVALS.CONFIGURE]}
              />
            ),
            children: [
              {
                path: ROUTES.APPROVAL_FLOWS,
                handle: { title: () => i18n.t("approvals.flows.title") },
                loader: withSession(flowsLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/approvals/flows")),
              },
            ],
          },

          /** Imports (each kind checks its own permission on the server) */
          {
            path: ROUTES.IMPORTS,
            handle: { title: () => i18n.t("imports.title") },
            loader: withSession(importsLoader),
            lazy: () =>
              lazyPage(() => import("@/pages/dashboard/imports/imports")),
          },
          {
            path: ROUTES.IMPORT,
            handle: {
              title: (data: unknown) =>
                (data as ImportData | undefined)?.info.title,
            },
            loader: withSession(importLoader),
            lazy: () =>
              lazyPage(() => import("@/pages/dashboard/imports/import")),
          },

          /** Shifts (backend requires shifts.read; planning needs shifts.manage) */
          {
            element: (
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.SHIFTS.READ]}
              />
            ),
            children: [
              {
                path: ROUTES.SHIFT_ROSTERS,
                handle: { title: () => i18n.t("shifts.rosters.title") },
                loader: withSession(rostersLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/shifts/rosters")),
              },
              {
                path: ROUTES.ROSTER,
                handle: {
                  title: (data: unknown) =>
                    (data as RosterData | undefined)?.roster.title ??
                    (data as RosterData | undefined)?.roster.orgUnit.name,
                },
                loader: withSession(rosterLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/shifts/roster")),
              },
              {
                path: ROUTES.SHIFT_SWAPS,
                handle: { title: () => i18n.t("shifts.swaps.title") },
                loader: withSession(swapsLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/shifts/swaps")),
              },
              {
                path: ROUTES.SHIFT_SETUP,
                handle: { title: () => i18n.t("shifts.setup.title") },
                loader: withSession(shiftSetupLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/shifts/shift-setup")
                  ),
              },
            ],
          },

          /** Attendance (backend requires attendance.read; entering needs attendance.manage) */
          {
            element: (
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.ATTENDANCE.READ]}
              />
            ),
            children: [
              {
                path: ROUTES.ATTENDANCE,
                handle: { title: () => i18n.t("attendance.register.title") },
                loader: withSession(attendanceLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/attendance/attendance")
                  ),
              },
              {
                path: ROUTES.ATTENDANCE_EMPLOYEE,
                handle: {
                  title: (data: unknown) =>
                    (data as EmployeeAttendanceData | undefined)?.employee
                      .fullName,
                },
                loader: withSession(employeeAttendanceLoader),
                lazy: () =>
                  lazyPage(
                    () =>
                      import("@/pages/dashboard/attendance/employee-attendance")
                  ),
              },
              {
                path: ROUTES.ATTENDANCE_CORRECTIONS,
                handle: {
                  title: () => i18n.t("attendance.corrections.title"),
                },
                loader: withSession(correctionsLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/attendance/corrections")
                  ),
              },
              {
                path: ROUTES.ATTENDANCE_OVERTIME,
                handle: { title: () => i18n.t("attendance.overtime.title") },
                loader: withSession(overtimeLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/attendance/overtime")
                  ),
              },
            ],
          },

          /** Exits (backend requires exits.read; starting one needs exits.manage) */
          {
            element: (
              <PermissionRoute requiredPermissions={[PERMISSIONS.EXITS.READ]} />
            ),
            children: [
              {
                path: ROUTES.EXITS,
                handle: { title: () => i18n.t("exits.title") },
                loader: withSession(exitsLoader),
                lazy: () =>
                  lazyPage(() => import("@/pages/dashboard/exits/exits")),
              },
              {
                element: (
                  <PermissionRoute
                    requiredPermissions={[
                      PERMISSIONS.EXITS.MANAGE,
                      PERMISSIONS.EMPLOYEES.READ,
                    ]}
                  />
                ),
                children: [
                  {
                    path: ROUTES.EXIT_NEW,
                    handle: { title: () => i18n.t("exits.form.new_title") },
                    loader: withSession(exitFormLoader),
                    lazy: () =>
                      lazyPage(
                        () => import("@/pages/dashboard/exits/exit-form")
                      ),
                  },
                  {
                    path: ROUTES.EXIT_EDIT,
                    handle: {
                      title: (data: unknown) =>
                        (data as ExitFormData | undefined)?.employee.fullName,
                    },
                    loader: withSession(exitFormLoader),
                    lazy: () =>
                      lazyPage(
                        () => import("@/pages/dashboard/exits/exit-form")
                      ),
                  },
                ],
              },
              {
                path: ROUTES.EXIT_DETAILS,
                handle: {
                  title: (data: unknown) =>
                    (data as ExitData | undefined)?.exit.employee.fullName,
                },
                loader: withSession(exitLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/exits/exit-details")
                  ),
              },
              {
                path: ROUTES.EXIT_CERTIFICATE,
                handle: { title: () => i18n.t("exits.certificate.heading") },
                loader: withSession(certificateLoader),
                lazy: () =>
                  lazyPage(
                    () => import("@/pages/dashboard/exits/exit-certificate")
                  ),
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

setRouteTree(routes.routes)
