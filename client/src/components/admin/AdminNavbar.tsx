
import { LogOut, ShieldCheck } from "lucide-react"
import BrandLogo from "@/components/BrandLogo"
import { useAppSelector } from "@/lib/hooks"
import useSignOut from "@/lib/useSignOut"
import Avatar from "@/components/Avatar"

export default function AdminNavbar() {
    const user = useAppSelector((state) => state.auth.user)
    const signOut = useSignOut()

    return (
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:px-8">
            <div className="flex items-center gap-4">
                <BrandLogo className="text-2xl" />
                <span className="hidden h-6 border-l border-slate-200 sm:block" />
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 sm:text-base">
                    <ShieldCheck aria-hidden="true" className="text-emerald-700" />
                    Admin workspace
                </span>
            </div>
            <div className="flex items-center gap-3 text-sm">
                <Avatar name={user?.name || "Administrator"} className="size-9 text-xs" />
                <span className="hidden text-slate-600 sm:inline">{user?.name || "Administrator"}</span>
                <button type="button" onClick={() => void signOut()}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800">
                    <LogOut size={16} aria-hidden="true" /> <span className="hidden sm:inline">Sign out</span>
                </button>
            </div>
        </header>
    )
}