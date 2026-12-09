import { useEffect, useState } from "react"
import Loading from "@/components/Loading"
import { api, getAllPages } from "@/services/api"
import type { ApiOrder } from "@/types/ecommerce"
import toast from "react-hot-toast"

const nextStatuses: Record<string, string[]> = {
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["PROCESSING", "CANCELLED"],
    PROCESSING: ["SHIPPED"],
    SHIPPED: ["DELIVERED"],
    DELIVERED: [],
    CANCELLED: [],
}

export default function AdminOrdersPage() {
    const [orders, setOrders] = useState<ApiOrder[]>([])
    const [loading, setLoading] = useState(true)
    const [updating, setUpdating] = useState<string | null>(null)

    useEffect(() => {
        void getAllPages<ApiOrder>("/admin/orders/")
            .then(setOrders)
            .catch((error: Error) => toast.error(error.message || "Unable to load orders."))
            .finally(() => setLoading(false))
    }, [])

    const updateStatus = async (order: ApiOrder, status: string) => {
        setUpdating(order.id)
        try {
            const updated = await api.patch<ApiOrder>(`/admin/orders/${order.id}/`, { status })
            setOrders((current) => current.map((item) => item.id === order.id ? updated : item))
            toast.success(`Order ${order.order_number} updated.`)
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to update the order.")
        } finally {
            setUpdating(null)
        }
    }

    if (loading) return <Loading />

    return (
        <section>
            <h1 className="mb-5 text-2xl text-slate-600">Manage <span className="font-medium text-slate-800">Orders</span></h1>
            {orders.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-slate-500">No orders have been placed.</p>
            ) : (
                <div className="max-w-6xl overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <table className="w-full min-w-[760px] text-left text-sm text-slate-600">
                        <thead className="bg-slate-50 text-xs uppercase text-slate-700">
                            <tr>
                                {["Order", "Customer", "Total", "Payment", "Payment status", "Order status", "Date"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {orders.map((order) => {
                                const allowed = nextStatuses[order.status] ?? []
                                return (
                                    <tr key={order.id}>
                                        <td className="px-4 py-3 font-medium text-slate-800">{order.order_number}</td>
                                        <td className="px-4 py-3">Customer #{order.userId}</td>
                                        <td className="px-4 py-3">{order.currency} {Number(order.total).toFixed(2)}</td>
                                        <td className="px-4 py-3">{order.paymentMethod}</td>
                                        <td className="px-4 py-3">{order.payment_status}</td>
                                        <td className="px-4 py-3">
                                            <select
                                                aria-label={`Update status for ${order.order_number}`}
                                                value={order.status}
                                                onChange={(event) => void updateStatus(order, event.target.value)}
                                                disabled={!allowed.length || updating === order.id}
                                                className="rounded border border-slate-200 p-2 disabled:bg-slate-50"
                                            >
                                                <option value={order.status}>{order.status}</option>
                                                {allowed.map((status) => <option key={status} value={status}>{status}</option>)}
                                            </select>
                                        </td>
                                        <td className="px-4 py-3">{new Date(order.created_at).toLocaleDateString()}</td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}
