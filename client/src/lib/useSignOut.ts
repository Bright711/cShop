import { useCallback } from "react"
import { useNavigate } from "react-router-dom"
import toast from "react-hot-toast"
import { useAppDispatch } from "@/lib/hooks"
import { setUser } from "@/lib/features/auth/authSlice"
import { logout } from "@/services/authService"

export default function useSignOut() {
    const dispatch = useAppDispatch()
    const navigate = useNavigate()

    return useCallback(async () => {
        try {
            await logout()
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not sign out.")
        } finally {
            dispatch(setUser(null))
            navigate("/")
        }
    }, [dispatch, navigate])
}
