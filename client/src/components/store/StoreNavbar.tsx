import { LogOut, Store } from "lucide-react"
import Link from "@/components/Link"
import { useAppSelector } from "@/lib/hooks"
import useSignOut from "@/lib/useSignOut"

export default function StoreNavbar() {
    const user = useAppSelector((state) => state.auth.user)
    const signOut = useSignOut()

    return (
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3 sm:px-8">
            <Link href="/store" className="inline-flex items-center gap-2 text-xl font-semibold text-slate-800">
                <Store aria-hidden="true" className="text-emerald-700" />
                Merchant workspace
            </Link>
            <div className="flex items-center gap-3 text-sm">
                <Link href="/store/settings" className="hidden text-slate-600 hover:text-emerald-700 sm:inline">
                    {user?.name || "Store profile"}
                </Link>
                <button type="button" onClick={() => void signOut()}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-50">
                    <LogOut size={16} aria-hidden="true" /> Sign out
                </button>
            </div>
        </header>
    )
}
