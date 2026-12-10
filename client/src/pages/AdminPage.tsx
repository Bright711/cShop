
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
        { title: 'Total Products', value: dashboardData?.products ?? 0, icon: ShoppingBasketIcon },
        { title: 'Total Revenue', value: `${currency} ${(dashboardData?.revenue ?? "0.00")}`, icon: CircleDollarSignIcon },
        { title: 'Total Orders', value: dashboardData?.orders ?? 0, icon: TagsIcon },
        { title: 'Total Stores', value: dashboardData?.stores ?? 0, icon: StoreIcon },
    ]

    useEffect(() => {
        void api.get<AdminDashboardData>("/admin/dashboard/")
            .then(setDashboardData)
            .catch((error: Error) => toast.error(error.message || "Unable to load the admin dashboard."))
            .finally(() => setLoading(false))
    }, [])

    if (loading) return <Loading />

    return (
        <div className="text-slate-500">
            <h1 className="text-2xl">Admin <span className="text-slate-800 font-medium">Dashboard</span></h1>

            {/* Cards */}
            <div className="flex flex-wrap gap-5 my-10 mt-4">
                {
                    dashboardCardsData.map((card, index) => (
                        <div key={index} className="flex items-center gap-10 border border-slate-200 p-3 px-6 rounded-lg">
                            <div className="flex flex-col gap-3 text-xs">
                                <p>{card.title}</p>
                                <b className="text-2xl font-medium text-slate-700">{card.value}</b>
                            </div>
                            <card.icon size={50} className=" w-11 h-11 p-2.5 text-slate-400 bg-slate-100 rounded-full" />
                        </div>
                    ))
                }
            </div>

            {/* Area Chart */}
            {dashboardData ? <OrdersAreaChart allOrders={dashboardData.allOrders} /> : (
                <p role="status" className="mt-8 text-sm">Dashboard data is unavailable.</p>
            )}
        </div>
    )
}