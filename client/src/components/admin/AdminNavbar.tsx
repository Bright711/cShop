
import { LogOut, ShieldCheck } from "lucide-react"
import Link from "@/components/Link"
import { useAppSelector } from "@/lib/hooks"
import useSignOut from "@/lib/useSignOut"

export default function AdminNavbar() {
    const user = useAppSelector((state) => state.auth.user)
    const signOut = useSignOut()

    return (
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3 sm:px-8">
            <Link href="/admin" className="inline-flex items-center gap-2 text-xl font-semibold text-slate-800">
                <ShieldCheck aria-hidden="true" className="text-emerald-700" />
                Administrator workspace
            </Link>
            <div className="flex items-center gap-3 text-sm">
                <span className="hidden text-slate-600 sm:inline">{user?.name || "Administrator"}</span>
                <button type="button" onClick={() => void signOut()}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-50">
                    <LogOut size={16} aria-hidden="true" /> Sign out
                </button>
            </div>
        </header>
    )
}