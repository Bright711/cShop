
import SellerNavbar from "./StoreNavbar"
import SellerSidebar from "./StoreSidebar"
import { Outlet } from "react-router-dom"
import { useEffect, useState } from "react"
import toast from "react-hot-toast"
import { api } from "@/services/api"
import type { ManagedStore } from "@/types/ecommerce"

const StoreLayout = () => {
    const [storeInfo, setStoreInfo] = useState<ManagedStore | null>(null)

    useEffect(() => {
        void api.get<ManagedStore>("/stores/mine/")
            .then(setStoreInfo)
            .catch((error: Error) => toast.error(error.message || "Unable to load your store details."))
    }, [])

    return (
        <div className="flex min-h-screen flex-col bg-slate-50">
            <SellerNavbar />
            <div className="flex flex-1 flex-col items-stretch overflow-y-auto sm:flex-row sm:items-start">
                <SellerSidebar storeInfo={storeInfo} />
                <main className="min-w-0 flex-1 p-5 lg:pl-12 lg:pt-12">
                    <Outlet />
                </main>
            </div>
        </div>
    )
}

export default StoreLayout