import LoadingPage from "@/components/loading-page"
import { useAuth } from "@/context/auth-context"
import { Navigate, Outlet, useSearchParams } from "react-router"
import { ROUTES } from "./routeConstants"

const PublicOnlyRoute = () => {
  const { isAuthenticated, isLoading } = useAuth()
  const [params] = useSearchParams()

  if (isLoading) return <LoadingPage />

  if (isAuthenticated) {
    // A protected loader sent them here with the page they asked for. Only
    // follow same-site paths, never "//host", "/\host" or a full URL.
    const from = params.get("from") ?? ""
    const safe = /^\/(?![/\\])/.test(from)
    return <Navigate to={safe ? from : ROUTES.DASHBOARD} replace />
  }

  return <Outlet />
}

export default PublicOnlyRoute
