import LoadingPage from "@/components/loading-page"
import { useAuth } from "@/context/auth-context"
import { Navigate, Outlet } from "react-router"
import { ROUTES } from "./routeConstants"

/**
 * Self-service gate: the pages show the signed-in employee's own record,
 * so accounts not linked to an employee go back to the dashboard.
 */
const EmployeeRoute = () => {
  const { user, isLoading } = useAuth()

  if (isLoading) return <LoadingPage />

  if (!user?.employeeUniqueId) {
    return <Navigate to={ROUTES.DASHBOARD} replace />
  }

  return <Outlet />
}

export default EmployeeRoute
