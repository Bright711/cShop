
import Loading from "@/components/Loading"
import OrdersAreaChart from "@/components/OrdersAreaChart"
import { CircleDollarSignIcon, ShoppingBasketIcon, StoreIcon, TagsIcon } from "lucide-react"
import { useEffect, useState } from "react"
import toast from "react-hot-toast"
import { api } from "@/services/api"
import type { AdminDashboard as AdminDashboardData } from "@/types/ecommerce"

export default function AdminDashboard() {

    const currency = import.meta.env.VITE_CURRENCY_SYMBOL || "KSh"

    const [loading, setLoading] = useState(true)
    const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null)

    const dashboardCardsData = [
        { title: 'Total products', value: dashboardData?.products ?? 0, icon: ShoppingBasketIcon, iconStyle: "bg-emerald-50 text-emerald-700" },
        { title: 'Total revenue', value: `${currency} ${dashboardData?.revenue ?? "0.00"}`, icon: CircleDollarSignIcon, iconStyle: "bg-green-50 text-green-700" },
        { title: 'Total orders', value: dashboardData?.orders ?? 0, icon: TagsIcon, iconStyle: "bg-blue-50 text-blue-700" },
        { title: 'Total stores', value: dashboardData?.stores ?? 0, icon: StoreIcon, iconStyle: "bg-amber-50 text-amber-700" },
    ]

    useEffect(() => {
        void api.get<AdminDashboardData>("/admin/dashboard/")
            .then(setDashboardData)
            .catch((error: Error) => toast.error(error.message || "Unable to load the admin dashboard."))
            .finally(() => setLoading(false))
    }, [])

    if (loading) return <Loading />

    return (
        <div className="space-y-8 text-slate-600">
            <header>
                <p className="text-sm font-medium text-emerald-700">Platform overview</p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Admin dashboard</h1>
                <p className="mt-2 text-sm text-slate-500">A live summary of C-Shop marketplace activity.</p>
            </header>

            <section aria-label="Platform statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {dashboardCardsData.map(({ title, value, icon: Icon, iconStyle }) => (
                    <article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex items-center justify-between gap-4">
                            <p className="text-sm font-medium text-slate-500">{title}</p>
                            <span className={`rounded-xl p-2.5 ${iconStyle}`}>
                                <Icon aria-hidden="true" size={21} />
                            </span>
                        </div>
                        <p className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
                    </article>
                ))}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5">
                    <h2 className="text-lg font-semibold text-slate-900">Orders over time</h2>
                    <p className="mt-1 text-sm text-slate-500">Order volume from the platform dashboard data.</p>
                </div>
                {dashboardData ? <OrdersAreaChart allOrders={dashboardData.allOrders} /> : (
                    <p role="status" className="text-sm">Dashboard data is unavailable.</p>
                )}
            </section>
        </div>
    )
}