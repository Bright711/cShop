

import Loading from "@/components/Loading"
import { useEffect } from "react"
import { useNavigate } from "react-router-dom"

export default function LoadingPage() {
    const navigate = useNavigate()

    useEffect(() => {
        const params = new URLSearchParams(window.location.search)
        const target = params.get('nextUrl')
        let safeTarget = "/"

        if (target?.startsWith("/") && !target.startsWith("//")) {
            const destination = new URL(target, window.location.origin)
            if (destination.origin === window.location.origin) {
                safeTarget = `${destination.pathname}${destination.search}${destination.hash}`
            }
        }

        const timeout = window.setTimeout(() => {
            navigate(safeTarget, { replace: true })
        }, 8000)

        return () => window.clearTimeout(timeout)
    }, [navigate])

    return <Loading />
}
