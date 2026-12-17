import { useEffect, useState, type FormEvent } from "react"
import toast from "react-hot-toast"
import { api, getAllPages } from "@/services/api"
import type { ApiCategory, ApiProduct, ManagedStore } from "@/types/ecommerce"

type ProductForm = {
    name: string
    description: string
    condition: "new" | "used"
    mrp: string
    price: string
    category_id: string
    store_id: string
    stock_quantity: string
    is_active: boolean
    is_featured: boolean
}

const emptyForm: ProductForm = {
    name: "",
    description: "",
    condition: "new",
    mrp: "",
    price: "",
    category_id: "",
    store_id: "",
    stock_quantity: "0",
    is_active: true,
    is_featured: false,
}

export default function AdminProductsPage() {
    const [products, setProducts] = useState<ApiProduct[]>([])
    const [categories, setCategories] = useState<ApiCategory[]>([])
    const [stores, setStores] = useState<ManagedStore[]>([])
    const [form, setForm] = useState<ProductForm>(emptyForm)
    const [editingProduct, setEditingProduct] = useState<ApiProduct | null>(null)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [deleting, setDeleting] = useState<string | null>(null)

    useEffect(() => {
        void Promise.all([
            getAllPages<ApiProduct>("/products/"),
            getAllPages<ApiCategory>("/categories/"),
            getAllPages<ManagedStore>("/stores/"),
        ])
            .then(([loadedProducts, loadedCategories, loadedStores]) => {
                setProducts(loadedProducts)
                setCategories(loadedCategories)
                setStores(loadedStores)
            })
            .catch((error: Error) => toast.error(error.message || "Unable to load products."))
            .finally(() => setLoading(false))
    }, [])

    const changeForm = <Field extends keyof ProductForm>(field: Field, value: ProductForm[Field]) => {
        setForm((current) => ({ ...current, [field]: value }))
    }

    const startEditing = (product: ApiProduct) => {
        const category = categories.find((item) => item.name === product.category)
        setEditingProduct(product)
        setForm({
            name: product.name,
            description: product.description,
            condition: product.condition,
            mrp: String(product.mrp),
            price: String(product.price),
            category_id: category?.id ?? "",
            store_id: product.storeId,
            stock_quantity: String(product.stock_quantity),
            is_active: product.is_active,
            is_featured: product.is_featured,
        })
    }

    const cancelEditing = () => {
        setEditingProduct(null)
        setForm(emptyForm)
    }

    const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setSaving(true)
        const payload = {
            ...form,
            mrp: Number(form.mrp).toFixed(2),
            price: Number(form.price).toFixed(2),
            stock_quantity: Number(form.stock_quantity),
        }
        try {
            if (editingProduct) {
                const updated = await api.patch<ApiProduct>(`/products/${editingProduct.id}/`, payload)
                setProducts((current) => current.map((item) => item.id === updated.id ? updated : item))
                toast.success("Product updated.")
            } else {
                const created = await api.post<ApiProduct>("/products/", payload)
                setProducts((current) => [created, ...current])
                toast.success("Product created.")
            }
            cancelEditing()
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to save product.")
        } finally {
            setSaving(false)
        }
    }

    const deleteProduct = async (product: ApiProduct) => {
        if (!window.confirm(`Delete ${product.name}?`)) return
        setDeleting(product.id)
        try {
            await api.delete(`/products/${product.id}/`)
            setProducts((current) => current.filter((item) => item.id !== product.id))
            if (editingProduct?.id === product.id) cancelEditing()
            toast.success("Product deleted.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to delete product.")
        } finally {
            setDeleting(null)
        }
    }

    if (loading) {
        return <p role="status" className="p-6 text-sm text-slate-500">Loading products…</p>
    }

    return (
        <section className="space-y-6">
            <header>
                <p className="text-sm font-medium text-emerald-700">Catalog</p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Manage products</h1>
                <p className="mt-2 text-sm text-slate-500">Create, update and remove marketplace products.</p>
            </header>

            <form onSubmit={saveProduct} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2">
                <h2 className="text-base font-semibold text-slate-900 sm:col-span-2">
                    {editingProduct ? `Edit ${editingProduct.name}` : "Add a product"}
                </h2>
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Product name
                    <input required maxLength={180} value={form.name} onChange={(event) => changeForm("name", event.target.value)} />
                </label>
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Store
                    <select required value={form.store_id} onChange={(event) => changeForm("store_id", event.target.value)}>
                        <option value="">Select a store</option>
                        {stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}
                    </select>
                </label>
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Category
                    <select required value={form.category_id} onChange={(event) => changeForm("category_id", event.target.value)}>
                        <option value="">Select a category</option>
                        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </select>
                </label>
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Stock quantity
                    <input required type="number" min="0" step="1" value={form.stock_quantity} onChange={(event) => changeForm("stock_quantity", event.target.value)} />
                </label>
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    List price
                    <input required type="number" min="0" step="0.01" value={form.mrp} onChange={(event) => changeForm("mrp", event.target.value)} />
                </label>
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Sale price
                    <input required type="number" min="0" step="0.01" value={form.price} onChange={(event) => changeForm("price", event.target.value)} />
                </label>
                <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">
                    Description
                    <textarea required rows={3} value={form.description} onChange={(event) => changeForm("description", event.target.value)} />
                </label>
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Product condition
                    <select required value={form.condition} onChange={(event) => changeForm("condition", event.target.value === "used" ? "used" : "new")}>
                        <option value="new">New</option>
                        <option value="used">Used</option>
                    </select>
                </label>
                <div className="flex flex-wrap gap-5 text-sm text-slate-700 sm:col-span-2">
                    <label className="flex items-center gap-2">
                        <input type="checkbox" checked={form.is_active} onChange={(event) => changeForm("is_active", event.target.checked)} />
                        Visible in marketplace
                    </label>
                    <label className="flex items-center gap-2">
                        <input type="checkbox" checked={form.is_featured} onChange={(event) => changeForm("is_featured", event.target.checked)} />
                        Featured product
                    </label>
                </div>
                <div className="flex gap-3 sm:col-span-2">
                    <button disabled={saving || stores.length === 0 || categories.length === 0} className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
                        {saving ? "Saving…" : editingProduct ? "Save changes" : "Create product"}
                    </button>
                    {editingProduct && (
                        <button type="button" onClick={cancelEditing} className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                            Cancel
                        </button>
                    )}
                </div>
            </form>

            {products.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No products found.</p>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <table className="w-full min-w-[760px] text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="px-4 py-3">Product</th>
                                <th className="px-4 py-3">Store</th>
                                <th className="px-4 py-3">Price</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {products.map((product) => (
                                <tr key={product.id} className="border-t border-slate-100">
                                    <td className="px-4 py-3">
                                        <p className="font-medium text-slate-800">{product.name}</p>
                                        <p className="text-xs text-slate-500">{product.category}</p>
                                    </td>
                                    <td className="px-4 py-3">{product.store.name}</td>
                                    <td className="px-4 py-3">{Number(product.price).toLocaleString()}</td>
                                    <td className="px-4 py-3">{product.is_active ? "Visible" : "Hidden"}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex gap-2">
                                            <button type="button" onClick={() => startEditing(product)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                                                Edit
                                            </button>
                                            <button type="button" onClick={() => void deleteProduct(product)} disabled={deleting === product.id} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">
                                                {deleting === product.id ? "Deleting…" : "Delete"}
                                            </button>
                                        </div>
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
