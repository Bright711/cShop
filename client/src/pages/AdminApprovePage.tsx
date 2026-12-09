
import StoreInfo from "@/components/admin/StoreInfo"
import Loading from "@/components/Loading"
import { useEffect, useState } from "react"
import toast from "react-hot-toast"
import { api, getAllPages } from "@/services/api"
import type { ManagedStore } from "@/types/ecommerce"

export default function AdminApprove() {

    const [stores, setStores] = useState<ManagedStore[]>([])
    const [loading, setLoading] = useState(true)
    const [updating, setUpdating] = useState<string | null>(null)

    const fetchStores = async () => {
        const items = await getAllPages<ManagedStore>("/stores/")
        setStores(items.filter((store) => store.status === "pending"))
    }

    const handleApprove = async ({ storeId, status }: { storeId: string; status: "approved" | "rejected" }) => {
        setUpdating(storeId)
        try {
            await api.patch(`/stores/${storeId}/`, { status })
            setStores((current) => current.filter((store) => store.id !== storeId))
            toast.success(`Store ${status}.`)
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to update this store.")
        } finally {
            setUpdating(null)
        }
    }

    useEffect(() => {
        void fetchStores()
            .catch((error: Error) => toast.error(error.message || "Unable to load store applications."))
            .finally(() => setLoading(false))
    }, [])

    return !loading ? (
        <div className="text-slate-500 mb-28">
            <h1 className="text-2xl">Approve <span className="text-slate-800 font-medium">Stores</span></h1>

            {stores.length ? (
                <div className="flex flex-col gap-4 mt-4">
                    {stores.map((store) => (
                        <div key={store.id} className="bg-white border rounded-lg shadow-sm p-6 flex max-md:flex-col gap-4 md:items-end max-w-4xl" >
                            {/* Store Info */}
                            <StoreInfo store={store} />

                            {/* Actions */}
                            <div className="flex gap-3 pt-2 flex-wrap">
                                <button disabled={updating === store.id} onClick={() => handleApprove({ storeId: store.id, status: 'approved' })} className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm disabled:opacity-50" >
                                    Approve
                                </button>
                                <button disabled={updating === store.id} onClick={() => handleApprove({ storeId: store.id, status: 'rejected' })} className="px-4 py-2 bg-slate-500 text-white rounded hover:bg-slate-600 text-sm disabled:opacity-50" >
                                    Reject
                                </button>
                            </div>
                        </div>
                    ))}

                </div>) : (
                <div className="flex items-center justify-center h-80">
                    <h1 className="text-3xl text-slate-400 font-medium">No Application Pending</h1>
                </div>
            )}
        </div>
    ) : <Loading />
}