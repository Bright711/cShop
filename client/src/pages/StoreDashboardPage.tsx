import { useEffect, useState } from "react"
import { BanknoteIcon, CircleDollarSignIcon, ShoppingBasketIcon, StarIcon, TagsIcon } from "lucide-react"
import Loading from "@/components/Loading"
import { useRouter } from "@/lib/navigation"
import toast from "react-hot-toast"
import { api } from "@/services/api"
import type { SellerDashboard as SellerDashboardData } from "@/types/ecommerce"

export default function Dashboard() {
    const currency = import.meta.env.VITE_CURRENCY_SYMBOL || "KSh"
    const router = useRouter()
    const [loading, setLoading] = useState(true)
    const [dashboardData, setDashboardData] = useState<SellerDashboardData | null>(null)

    useEffect(() => {
        void api.get<SellerDashboardData>("/store/dashboard/")
            .then(setDashboardData)
            .catch((error: Error) => toast.error(error.message || "Unable to load the seller dashboard."))
            .finally(() => setLoading(false))
    }, [])

    if (loading) return <Loading />

    const cards = [
        { title: "Total products", value: dashboardData?.totalProducts ?? 0, icon: ShoppingBasketIcon, iconStyle: "bg-emerald-50 text-emerald-700" },
        { title: "Paid earnings", value: `${currency} ${dashboardData?.totalEarnings ?? "0.00"}`, icon: CircleDollarSignIcon, iconStyle: "bg-green-50 text-green-700" },
        { title: "COD amount due", value: `${currency} ${dashboardData?.cashOnDeliveryDue ?? "0.00"}`, icon: BanknoteIcon, iconStyle: "bg-amber-50 text-amber-700" },
        { title: "Total orders", value: dashboardData?.totalOrders ?? 0, icon: TagsIcon, iconStyle: "bg-blue-50 text-blue-700" },
        { title: "Approved reviews", value: dashboardData?.ratings.length ?? 0, icon: StarIcon, iconStyle: "bg-amber-50 text-amber-700" },
    ]

    return (
        <section className="mb-20 space-y-8 text-slate-600">
            <header>
                <p className="text-sm font-medium text-emerald-700">Store overview</p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Merchant dashboard</h1>
                <p className="mt-2 text-sm text-slate-500">Your store activity and customer feedback at a glance.</p>
            </header>
            {dashboardData ? (
                <>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                        {cards.map(({ title, value, icon: Icon, iconStyle }) => (
                            <article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                                <div className="flex items-center justify-between gap-4">
                                    <p className="text-sm font-medium text-slate-500">{title}</p>
                                    <span className={`rounded-xl p-2.5 ${iconStyle}`}>
                                        <Icon aria-hidden="true" size={21} />
                                    </span>
                                </div>
                                <strong className="mt-5 block text-2xl font-semibold tracking-tight text-slate-900">{value}</strong>
                            </article>
                        ))}
                    </div>
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <div className="mb-4">
                            <h2 className="text-lg font-semibold text-slate-900">Customer reviews</h2>
                            <p className="mt-1 text-sm text-slate-500">Approved feedback for your products.</p>
                        </div>
                        {dashboardData.ratings.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm">No approved reviews yet.</p>
                        ) : dashboardData.ratings.map((review) => (
                            <article key={review.id} className="flex flex-col justify-between gap-4 border-t border-slate-100 py-5 first:border-t-0 sm:flex-row sm:items-center">
                                <div>
                                    <p className="font-medium text-slate-800">{review.user.name || "Customer"} · {review.rating}/5</p>
                                    <p className="mt-1 text-sm">{review.review}</p>
                                    <p className="mt-2 text-xs text-slate-400">{new Date(review.createdAt).toLocaleDateString()}</p>
                                </div>
                                <div className="sm:text-right">
                                    <p className="text-xs text-slate-400">{review.product.category}</p>
                                    <p className="font-medium text-slate-800">{review.product.name}</p>
                                    <button
                                        type="button"
                                        onClick={() => router.push(`/product/${review.product.id}`)}
                                        className="mt-2 rounded-lg bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800 transition-colors hover:bg-emerald-100"
                                    >
                                        View product
                                    </button>
                                </div>
                            </article>
                        ))}
                    </section>
                </>
            ) : <p role="status" className="mt-6">Dashboard data is unavailable.</p>}
        </section>
    )
}
