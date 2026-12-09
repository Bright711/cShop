import { Navigate, Outlet, useLocation } from "react-router-dom"
import Loading from "@/components/Loading"
import { useAppSelector } from "@/lib/hooks"
import type { ApiUser } from "@/types/ecommerce"

export default function RequireRole({ roles }: { roles: ApiUser["role"][] }) {
    const user = useAppSelector((state) => state.auth.user)
    const initialized = useAppSelector((state) => state.auth.initialized)
    const location = useLocation()

    if (!initialized) return <Loading />
    if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
    if (!roles.includes(user.role)) return <Navigate to="/" replace />
    return <Outlet />
}
