export const ROUTES = {
  // Authentication (full paths for navigation / API)
  LOGIN: "/auth/login",
  REGISTER: "/auth/register",
  FORGOT_PASSWORD: "/auth/forgot-password",
  RESET_PASSWORD: "/auth/reset-password",
  OAUTH_CALLBACK: "/auth/callback",

  // Dashboards
  HOME: "/",
  DASHBOARD: "/dashboard",
  USERS: "/users",
  USER_DETAILS: "/users/:uniqueId",
  ROLES: "/roles",
  SETTINGS: "/settings",
  SYSTEM_SETTINGS: "/system-settings",
  ORGANISATION: "/organisation",
  SALARY_SCALE_DETAILS: "/organisation/salary-scales/:uniqueId",
  EMPLOYEES: "/employees",
  EMPLOYEE_NEW: "/employees/new",
  EMPLOYEE_IMPORT: "/employees/import",
  EMPLOYEE_APPROVALS: "/employees/approvals",
  EMPLOYEE_DUE: "/employees/due",
  EMPLOYEE_DETAILS: "/employees/:uniqueId",
  EMPLOYEE_EDIT: "/employees/:uniqueId/edit",
  CONTRACTS: "/contracts",
  CONTRACT_NEW: "/contracts/new",
  CONTRACT_DETAILS: "/contracts/:uniqueId",
  CONTRACT_EDIT: "/contracts/:uniqueId/edit",
  EXITS: "/exits",
  EXIT_NEW: "/exits/new",
  EXIT_DETAILS: "/exits/:uniqueId",
  EXIT_EDIT: "/exits/:uniqueId/edit",
  EXIT_CERTIFICATE: "/exits/:uniqueId/certificate",
  PAY_REGISTER: "/payroll",
  PAY_COMPONENTS: "/payroll/components",
  PAY_COMPONENT_DETAILS: "/payroll/components/:uniqueId",
  PAY_RUNS: "/payroll/runs",
  PAY_RUN_DETAILS: "/payroll/runs/:uniqueId",
  PAYSLIP: "/payroll/payslips/:uniqueId",

  // Error
  NOT_FOUND: "/404",
  FORBIDDEN: "/403",
}

/**
 * Relative segments used inside the nested `path: "auth"` route group.
 * React Router resolves these relative to the parent — "login" under
 * path: "auth" becomes /auth/login.
 */
export const AUTH_ROUTES = {
  LOGIN: "login",
  REGISTER: "register",
  FORGOT_PASSWORD: "forgot-password",
  RESET_PASSWORD: "reset-password",
  OAUTH_CALLBACK: "callback",
}
