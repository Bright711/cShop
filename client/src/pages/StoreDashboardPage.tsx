import { useEffect, useState } from "react"
import { CircleDollarSignIcon, ShoppingBasketIcon, StarIcon, TagsIcon } from "lucide-react"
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
        { title: "Total products", value: dashboardData?.totalProducts ?? 0, icon: ShoppingBasketIcon },
        { title: "Paid earnings", value: `${currency} ${dashboardData?.totalEarnings ?? "0.00"}`, icon: CircleDollarSignIcon },
        { title: "Total orders", value: dashboardData?.totalOrders ?? 0, icon: TagsIcon },
        { title: "Approved reviews", value: dashboardData?.ratings.length ?? 0, icon: StarIcon },
    ]

    return (
        <section className="mb-28 text-slate-600">
            <h1 className="text-2xl">Seller <span className="font-medium text-slate-800">Dashboard</span></h1>
            {dashboardData ? (
                <>
                    <div className="my-8 flex flex-wrap gap-4">
                        {cards.map(({ title, value, icon: Icon }) => (
                            <article key={title} className="flex min-w-52 items-center justify-between gap-8 rounded-lg border border-slate-200 bg-white p-4">
                                <div>
                                    <p className="text-xs">{title}</p>
                                    <strong className="mt-2 block text-2xl text-slate-800">{value}</strong>
                                </div>
                                <Icon aria-hidden="true" size={40} className="rounded-full bg-slate-100 p-2 text-slate-500" />
                            </article>
                        ))}
                    </div>
                    <h2 className="text-lg font-medium text-slate-800">Recent customer reviews</h2>
                    {dashboardData.ratings.length === 0 ? (
                        <p className="mt-4 rounded-lg border border-dashed border-slate-300 p-6">No approved reviews yet.</p>
                    ) : dashboardData.ratings.map((review) => (
                        <article key={review.id} className="flex max-w-4xl flex-col justify-between gap-4 border-b border-slate-200 py-5 sm:flex-row sm:items-center">
                            <div>
                                <p className="font-medium text-slate-800">{review.user.name || "Customer"} · {review.rating}/5</p>
                                <p className="mt-1 text-sm">{review.review}</p>
                                <p className="mt-2 text-xs text-slate-400">{new Date(review.createdAt).toLocaleDateString()}</p>
                            </div>
                            <div className="sm:text-right">
                                <p className="text-xs text-slate-400">{review.product.category}</p>
                                <p className="font-medium">{review.product.name}</p>
                                <button
                                    type="button"
                                    onClick={() => router.push(`/product/${review.product.id}`)}
                                    className="mt-2 rounded bg-slate-100 px-4 py-2 text-sm hover:bg-slate-200"
                                >
                                    View product
                                </button>
                            </div>
                        </article>
                    ))}
                </>
            ) : <p role="status" className="mt-6">Dashboard data is unavailable.</p>}
        </section>
    )
}
