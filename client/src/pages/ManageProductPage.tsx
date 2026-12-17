import { useEffect, useState } from "react"
import Image from "@/components/Image"
import Loading from "@/components/Loading"
import toast from "react-hot-toast"
import { api, getAllPages } from "@/services/api"
import type { ApiProduct } from "@/types/ecommerce"

export default function StoreManageProducts() {
    const currency = import.meta.env.VITE_CURRENCY_SYMBOL || "KSh"
    const [loading, setLoading] = useState(true)
    const [products, setProducts] = useState<ApiProduct[]>([])
    const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({})
    const [updating, setUpdating] = useState<string | null>(null)
    const [uploadingImage, setUploadingImage] = useState<string | null>(null)
    const [deleting, setDeleting] = useState<string | null>(null)

    useEffect(() => {
        void api.get("/store/dashboard/")
            .then(async () => {
                const items = await getAllPages<ApiProduct>("/products/mine/")
                setProducts(items)
                setStockDrafts(Object.fromEntries(items.map((product) => [product.id, String(product.stock_quantity)])))
            })
            .catch((error: Error) => toast.error(error.message || "Unable to load your products."))
            .finally(() => setLoading(false))
    }, [])

    const saveStock = async (product: ApiProduct) => {
        const quantity = Number(stockDrafts[product.id])
        if (!Number.isInteger(quantity) || quantity < 0) {
            toast.error("Stock quantity must be a non-negative whole number.")
            setStockDrafts((current) => ({ ...current, [product.id]: String(product.stock_quantity) }))
            return
        }
        if (quantity === product.stock_quantity) return
        setUpdating(product.id)
        try {
            const updated = await api.patch<ApiProduct>(`/products/${product.id}/`, { stock_quantity: quantity })
            setProducts((current) => current.map((item) => item.id === product.id ? updated : item))
            toast.success("Inventory updated.")
        } catch (error) {
            setStockDrafts((current) => ({ ...current, [product.id]: String(product.stock_quantity) }))
            toast.error(error instanceof Error ? error.message : "Unable to update inventory.")
        } finally {
            setUpdating(null)
        }
    }

    const toggleActive = async (product: ApiProduct) => {
        setUpdating(product.id)
        try {
            const updated = await api.patch<ApiProduct>(`/products/${product.id}/`, { is_active: !product.is_active })
            setProducts((current) => current.map((item) => item.id === product.id ? updated : item))
            toast.success(updated.is_active ? "Product is now visible." : "Product is now hidden.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to update product visibility.")
        } finally {
            setUpdating(null)
        }
    }

    const uploadImage = async (product: ApiProduct, file: File | undefined) => {
        if (!file) return
        setUploadingImage(product.id)
        try {
            const formData = new FormData()
            formData.append("image", file)
            formData.append("alt_text", product.name)
            formData.append("display_order", String(product.images.length))
            await api.upload(`/products/${product.id}/images/`, formData)
            const updated = await api.get<ApiProduct>(`/products/${product.id}/`)
            setProducts((current) => current.map((item) => item.id === product.id ? updated : item))
            toast.success("Product image uploaded.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to upload the image.")
        } finally {
            setUploadingImage(null)
        }
    }

    const deleteProduct = async (product: ApiProduct) => {
        if (!window.confirm(`Delete ${product.name}?`)) return
        setDeleting(product.id)
        try {
            await api.delete(`/products/${product.id}/`)
            setProducts((current) => current.filter((item) => item.id !== product.id))
            toast.success("Product deleted.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to delete product.")
        } finally {
            setDeleting(null)
        }
    }

    if (loading) return <Loading />

    return (
        <section className="mb-20 space-y-6">
            <header>
                <p className="text-sm font-medium text-emerald-700">Inventory</p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Manage products</h1>
                <p className="mt-2 text-sm text-slate-500">Update stock, visibility and product images for your store.</p>
            </header>
            {products.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">You have not added any products yet.</p>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <table className="w-full min-w-[820px] text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="px-4 py-3">Product</th>
                                <th className="px-4 py-3">Category</th>
                                <th className="px-4 py-3">Price</th>
                                <th className="px-4 py-3">Stock</th>
                                <th className="px-4 py-3">Image</th>
                                <th className="px-4 py-3">Visible</th>
                                <th className="px-4 py-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {products.map((product) => (
                                <tr key={product.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <Image width={48} height={48} className="h-12 w-12 rounded-lg border border-slate-100 object-cover" src={product.images[0]} alt={product.name} />
                                            <span className="font-medium text-slate-800">{product.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">{product.category}</td>
                                    <td className="px-4 py-3">{currency} {Number(product.price).toLocaleString()}</td>
                                    <td className="px-4 py-3">
                                        <input
                                            type="number"
                                            min="0"
                                            step="1"
                                            aria-label={`${product.name} stock quantity`}
                                            value={stockDrafts[product.id] ?? product.stock_quantity}
                                            onChange={(event) => setStockDrafts((current) => ({ ...current, [product.id]: event.target.value }))}
                                            onBlur={() => void saveStock(product)}
                                            onKeyDown={(event) => {
                                                if (event.key === "Enter") {
                                                    event.preventDefault()
                                                    void saveStock(product)
                                                }
                                            }}
                                            disabled={updating === product.id}
                                            className="w-24"
                                        />
                                    </td>
                                    <td className="px-4 py-3">
                                        <label className="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50">
                                            {uploadingImage === product.id ? "Uploading…" : "Add image"}
                                            <input
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                aria-label={`Upload image for ${product.name}`}
                                                disabled={uploadingImage === product.id}
                                                onChange={(event) => {
                                                    void uploadImage(product, event.target.files?.[0])
                                                    event.target.value = ""
                                                }}
                                                className="sr-only"
                                            />
                                        </label>
                                    </td>
                                    <td className="px-4 py-3">
                                        <input
                                            type="checkbox"
                                            aria-label={`Set ${product.name} visible`}
                                            checked={product.is_active}
                                            onChange={() => void toggleActive(product)}
                                            disabled={updating === product.id}
                                        />
                                    </td>
                                    <td className="px-4 py-3">
                                        <button
                                            type="button"
                                            onClick={() => void deleteProduct(product)}
                                            disabled={deleting === product.id}
                                            className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                                        >
                                            {deleting === product.id ? "Deleting…" : "Delete"}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}
