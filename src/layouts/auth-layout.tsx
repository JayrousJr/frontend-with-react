import { RouteTitle } from "@/components/document-title"
import { Outlet } from "react-router"

const AuthLayout = () => {
  return (
    <div>
      <RouteTitle />
      <Outlet />
    </div>
  )
}

export default AuthLayout
