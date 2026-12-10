import { useEffect, useState } from "react"
import Loading from "@/components/Loading"
import toast from "react-hot-toast"
import { api } from "@/services/api"
import type { ApiOrderItem, SellerFulfillment } from "@/types/ecommerce"

const nextStatuses: Record<SellerFulfillment["fulfillment_status"], SellerFulfillment["fulfillment_status"] | null> = {
    CONFIRMED: "PROCESSING",
    PROCESSING: "SHIPPED",
    SHIPPED: "DELIVERED",
    DELIVERED: null,
}

function itemName(item: ApiOrderItem) {
    return item.product?.name || item.product_name
}

export default function StoreOrders() {
    const currency = import.meta.env.VITE_CURRENCY_SYMBOL || "KSh"
    const [fulfillments, setFulfillments] = useState<SellerFulfillment[]>([])
    const [loading, setLoading] = useState(true)
    const [updating, setUpdating] = useState<string | null>(null)
    const [selected, setSelected] = useState<SellerFulfillment | null>(null)

    useEffect(() => {
        void api.get<SellerFulfillment[]>("/store/orders/")
            .then(setFulfillments)
            .catch((error: Error) => toast.error(error.message || "Unable to load store orders."))
            .finally(() => setLoading(false))
    }, [])

    const updateFulfillment = async (item: SellerFulfillment) => {
        const status = nextStatuses[item.fulfillment_status]
        if (!status) return
        setUpdating(item.fulfillment_id)
        try {
            const updated = await api.patch<SellerFulfillment>(`/store/orders/${item.fulfillment_id}/`, { status })
            setFulfillments((current) => current.map((fulfillment) => fulfillment.fulfillment_id === item.fulfillment_id ? updated : fulfillment))
            setSelected((current) => current?.fulfillment_id === item.fulfillment_id ? updated : current)
            toast.success(`Fulfillment updated to ${status.toLowerCase()}.`)
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to update order status.")
        } finally {
            setUpdating(null)
        }
    }

    if (loading) return <Loading />

    return (
        <section>
            <h1 className="mb-5 text-2xl text-slate-600">Store <span className="font-medium text-slate-800">Orders</span></h1>
            {fulfillments.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-slate-500">No orders have been placed for your store.</p>
            ) : (
                <div className="max-w-6xl overflow-x-auto rounded-md border border-slate-200 bg-white">
                    <table className="w-full min-w-[780px] text-left text-sm text-slate-600">
                        <thead className="bg-slate-50 text-xs uppercase text-slate-700">
                            <tr>
                                {["Order", "Customer", "Total", "Payment", "Fulfillment", "Date", "Action"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {fulfillments.map((fulfillment) => {
                                const nextStatus = nextStatuses[fulfillment.fulfillment_status]
                                return (
                                    <tr key={fulfillment.fulfillment_id}>
                                        <td className="px-4 py-3 font-medium text-slate-800">{fulfillment.order.order_number}</td>
                                        <td className="px-4 py-3">Customer #{fulfillment.order.userId}</td>
                                        <td className="px-4 py-3">{currency} {Number(fulfillment.order.total).toFixed(2)}</td>
                                        <td className="px-4 py-3">{fulfillment.order.paymentMethod} · {fulfillment.order.payment_status}</td>
                                        <td className="px-4 py-3">{fulfillment.fulfillment_status}</td>
                                        <td className="px-4 py-3">{new Date(fulfillment.order.created_at).toLocaleDateString()}</td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2">
                                                <button type="button" onClick={() => setSelected(fulfillment)} className="rounded bg-slate-100 px-3 py-1.5 hover:bg-slate-200">Details</button>
                                                {nextStatus && (
                                                    <button
                                                        type="button"
                                                        disabled={updating === fulfillment.fulfillment_id}
                                                        onClick={() => void updateFulfillment(fulfillment)}
                                                        className="rounded bg-green-700 px-3 py-1.5 text-white hover:bg-green-800 disabled:opacity-50"
                                                    >
                                                        {updating === fulfillment.fulfillment_id ? "Saving..." : `Mark ${nextStatus.toLowerCase()}`}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {selected && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelected(null)}>
                    <section role="dialog" aria-modal="true" aria-labelledby="seller-order-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-6 text-sm text-slate-600" onClick={(event) => event.stopPropagation()}>
                        <h2 id="seller-order-title" className="mb-4 text-xl font-semibold text-slate-900">Order {selected.order.order_number}</h2>
                        <p>{selected.order.address.name} · {selected.order.address.phone}</p>
                        <p>{selected.order.address.street}, {selected.order.address.city}, {selected.order.address.state} {selected.order.address.zip}, {selected.order.address.country}</p>
                        <p className="mt-2">Payment: {selected.order.paymentMethod} · {selected.order.payment_status}</p>
                        <p>Fulfillment: {selected.fulfillment_status}{selected.tracking_number ? ` · ${selected.tracking_number}` : ""}</p>
                        <div className="my-4 divide-y divide-slate-100 border-y border-slate-100">
                            {selected.orderItems.map((item) => {
                                const image = "images" in item.product ? item.product.images[0] : ""
                                return (
                                    <div key={item.id} className="flex items-center gap-3 py-3">
                                        {image && <img src={image} alt="" className="h-14 w-14 rounded object-cover" />}
                                        <div className="flex-1">
                                            <p className="font-medium text-slate-800">{itemName(item)}</p>
                                            <p>Quantity: {item.quantity} · {currency} {Number(item.price).toFixed(2)}</p>
                                        </div>
                                        <p>{currency} {Number(item.subtotal).toFixed(2)}</p>
                                    </div>
                                )
                            })}
                        </div>
                        <div className="flex justify-end">
                            <button type="button" onClick={() => setSelected(null)} className="rounded bg-slate-200 px-4 py-2 hover:bg-slate-300">Close</button>
                        </div>
                    </section>
                </div>
            )}
        </section>
    )
}
