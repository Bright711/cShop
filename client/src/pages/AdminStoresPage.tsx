
import StoreInfo from "@/components/admin/StoreInfo"
import Loading from "@/components/Loading"
import { useEffect, useState } from "react"
import toast from "react-hot-toast"
import { api, getAllPages } from "@/services/api"
import type { ManagedStore } from "@/types/ecommerce"

export default function AdminStores() {

    const [stores, setStores] = useState<ManagedStore[]>([])
    const [loading, setLoading] = useState(true)
    const [updating, setUpdating] = useState<string | null>(null)

    const fetchStores = async () => {
        const items = await getAllPages<ManagedStore>("/stores/")
        setStores(items.filter((store) => store.status === "approved"))
    }

    const toggleIsActive = async (storeId: string) => {
        const store = stores.find((item) => item.id === storeId)
        if (!store) return
        setUpdating(storeId)
        try {
            const updated = await api.patch<ManagedStore>(`/stores/${storeId}/`, { is_active: !store.is_active })
            setStores((current) => current.map((item) => item.id === storeId ? updated : item))
            toast.success(`Store ${updated.is_active ? "activated" : "deactivated"}.`)
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to update this store.")
        } finally {
            setUpdating(null)
        }
    }

    useEffect(() => {
        void fetchStores()
            .catch((error: Error) => toast.error(error.message || "Unable to load stores."))
            .finally(() => setLoading(false))
    }, [])

    return !loading ? (
        <div className="text-slate-500 mb-28">
            <h1 className="text-2xl">Live <span className="text-slate-800 font-medium">Stores</span></h1>

            {stores.length ? (
                <div className="flex flex-col gap-4 mt-4">
                    {stores.map((store) => (
                        <div key={store.id} className="bg-white border border-slate-200 rounded-lg shadow-sm p-6 flex max-md:flex-col gap-4 md:items-end max-w-4xl" >
                            {/* Store Info */}
                            <StoreInfo store={store} />

                            {/* Actions */}
                            <div className="flex items-center gap-3 pt-2 flex-wrap">
                                <p>Active</p>
                                <label className="relative inline-flex items-center cursor-pointer text-gray-900">
                                    <input type="checkbox" aria-label={`Set ${store.name} active`} className="sr-only peer" onChange={() => toggleIsActive(store.id)} checked={store.is_active} disabled={updating === store.id} />
                                    <div className="w-9 h-5 bg-slate-300 rounded-full peer peer-checked:bg-green-600 transition-colors duration-200"></div>
                                    <span className="dot absolute left-1 top-1 w-3 h-3 bg-white rounded-full transition-transform duration-200 ease-in-out peer-checked:translate-x-4"></span>
                                </label>
                            </div>
                        </div>
                    ))}

                </div>
            ) : (
                <div className="flex items-center justify-center h-80">
                    <h1 className="text-3xl text-slate-400 font-medium">No stores Available</h1>
                </div>
            )
            }
        </div>
    ) : <Loading />
}