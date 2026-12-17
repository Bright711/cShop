import { useEffect, useState, type ChangeEvent, type FormEvent } from "react"
import { assets } from "@/assets/assets"
import Image from "@/components/Image"
import toast from "react-hot-toast"
import { api } from "@/services/api"
import type { ApiCategory, ApiProduct, Paginated } from "@/types/ecommerce"

const imageSlots = [0, 1, 2, 3] as const

type ProductForm = {
    name: string
    description: string
    condition: "new" | "used"
    mrp: string
    price: string
    category_id: string
    stock_quantity: string
}

const emptyProduct: ProductForm = {
    name: "",
    description: "",
    condition: "new",
    mrp: "",
    price: "",
    category_id: "",
    stock_quantity: "1",
}

export default function StoreAddProduct() {
    const [categories, setCategories] = useState<ApiCategory[]>([])
    const [productInfo, setProductInfo] = useState(emptyProduct)
    const [images, setImages] = useState<(File | null)[]>([null, null, null, null])
    const [imagePreviews, setImagePreviews] = useState<(string | null)[]>([null, null, null, null])
    const [showCategoryForm, setShowCategoryForm] = useState(false)
    const [categoryName, setCategoryName] = useState("")
    const [categoryDescription, setCategoryDescription] = useState("")
    const [creatingCategory, setCreatingCategory] = useState(false)
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        void api.get<Paginated<ApiCategory> | ApiCategory[]>("/categories/")
            .then((response) => setCategories(Array.isArray(response) ? response : response.results))
            .catch((error: Error) => toast.error(error.message || "Unable to load categories."))
    }, [])

    useEffect(() => {
        const previews = images.map((image) => image ? URL.createObjectURL(image) : null)
        setImagePreviews(previews)
        return () => previews.forEach((preview) => { if (preview) URL.revokeObjectURL(preview) })
    }, [images])

    const onChangeHandler = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setProductInfo((current) => ({ ...current, [event.target.name]: event.target.value }))
    }

    const createCategory = async () => {
        const name = categoryName.trim()
        if (!name || creatingCategory) return
        setCreatingCategory(true)
        try {
            const category = await api.post<ApiCategory>("/categories/", {
                name,
                description: categoryDescription.trim(),
            })
            setCategories((current) => [...current, category].sort((a, b) => a.name.localeCompare(b.name)))
            setProductInfo((current) => ({ ...current, category_id: category.id }))
            setCategoryName("")
            setCategoryDescription("")
            setShowCategoryForm(false)
            toast.success("Category created and selected.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to create category.")
        } finally {
            setCreatingCategory(false)
        }
    }

    const onSubmitHandler = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setLoading(true)
        let createdProductId: string | null = null
        try {
            const product = await api.post<ApiProduct>("/products/", {
                ...productInfo,
                mrp: Number(productInfo.mrp).toFixed(2),
                price: Number(productInfo.price).toFixed(2),
                stock_quantity: Number(productInfo.stock_quantity),
            })
            createdProductId = product.id
            setProductInfo(emptyProduct)
            setImages([null, null, null, null])
            const selectedImages = images.filter((image): image is File => image !== null)
            for (const [index, image] of selectedImages.entries()) {
                const formData = new FormData()
                formData.append("image", image)
                formData.append("alt_text", productInfo.name)
                formData.append("display_order", String(index))
                await api.upload(`/products/${product.id}/images/`, formData)
            }
            toast.success("Product created.")
        } catch (error) {
            if (createdProductId) {
                toast.error(`Product ${createdProductId} was created, but an image failed to upload. Add the image from Manage Products.`)
            } else {
                toast.error(error instanceof Error ? error.message : "Unable to create product.")
            }
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={onSubmitHandler} className="mb-20 space-y-6 text-slate-600">
            <header>
                <p className="text-sm font-medium text-emerald-700">Inventory</p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Add a product</h1>
                <p className="mt-2 text-sm text-slate-500">Add product details, pricing, stock and images to your store.</p>
            </header>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Product images</h2>
            <p className="mt-1 text-sm text-slate-500">Upload up to four JPG, PNG or WebP images.</p>
            <div className="mt-4 flex flex-wrap gap-3">
                {imageSlots.map((slot) => (
                    <label key={slot} htmlFor={`product-image-${slot}`} className="cursor-pointer">
                        <Image
                            width={300}
                            height={300}
                            className="h-16 w-16 rounded border border-slate-200 object-cover"
                            src={imagePreviews[slot] ?? assets.upload_area}
                            alt={images[slot]?.name ?? "Upload product image"}
                        />
                        <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            id={`product-image-${slot}`}
                            aria-label={`Upload product image ${slot + 1}`}
                            onChange={(event) => setImages((current) => current.map((image, index) => index === slot ? event.target.files?.[0] ?? null : image))}
                            hidden
                        />
                    </label>
                ))}
            </div>
            </section>
            <section className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Product details</h2>
            <label className="grid max-w-3xl gap-2 text-sm font-medium text-slate-700">
                Product name
                <input name="name" value={productInfo.name} onChange={onChangeHandler} placeholder="e.g. Everyday carry bag" className="w-full" required />
            </label>
            <label className="grid max-w-3xl gap-2 text-sm font-medium text-slate-700">
                Description
                <textarea name="description" value={productInfo.description} onChange={onChangeHandler} rows={5} placeholder="Describe the product, its features and materials." className="w-full resize-y py-3" required />
            </label>
            <label className="grid max-w-xs gap-2 text-sm font-medium text-slate-700">
                Product condition
                <select name="condition" value={productInfo.condition} onChange={(event) => {
                    setProductInfo((current) => ({
                        ...current,
                        condition: event.target.value === "used" ? "used" : "new",
                    }))
                }} className="w-full" required>
                    <option value="new">New</option>
                    <option value="used">Used</option>
                </select>
            </label>
            <div className="grid max-w-4xl gap-4 sm:grid-cols-3">
                <label className="grid gap-2 text-sm font-medium text-slate-700">
                    List price (KSh)
                    <input type="number" min="0.01" step="0.01" name="mrp" value={productInfo.mrp} onChange={onChangeHandler} placeholder="0.00" className="w-full" required />
                </label>
                <label className="grid gap-2 text-sm font-medium text-slate-700">
                    Sale price (KSh)
                    <input type="number" min="0.01" step="0.01" name="price" value={productInfo.price} onChange={onChangeHandler} placeholder="0.00" className="w-full" required />
                </label>
                <label className="grid gap-2 text-sm font-medium text-slate-700">
                    Stock quantity
                    <input type="number" min="0" step="1" name="stock_quantity" value={productInfo.stock_quantity} onChange={onChangeHandler} className="w-full" required />
                </label>
            </div>
            <div className="max-w-3xl">
                <label className="grid gap-2 text-sm font-medium text-slate-700">
                    Category
                    <select
                        name="category_id"
                        value={productInfo.category_id}
                        onChange={(event) => setProductInfo({ ...productInfo, category_id: event.target.value })}
                        className="w-full"
                        required
                    >
                        <option value="">Select a category</option>
                        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </select>
                </label>
                <button type="button" onClick={() => setShowCategoryForm((open) => !open)}
                    className="mt-3 text-sm font-medium text-emerald-800 underline underline-offset-4">
                    {showCategoryForm ? "Cancel new category" : "Create a category"}
                </button>
                {showCategoryForm && (
                    <div className="mt-4 grid gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                        <p className="text-sm text-slate-600">New categories are only available to your store.</p>
                        <label className="grid gap-1 text-sm">
                            Category name
                            <input value={categoryName} onChange={(event) => setCategoryName(event.target.value)}
                                maxLength={100} className="w-full" />
                        </label>
                        <label className="grid gap-1 text-sm">
                            Description (optional)
                            <textarea value={categoryDescription} onChange={(event) => setCategoryDescription(event.target.value)}
                                rows={2} className="w-full resize-y" />
                        </label>
                        <button type="button" onClick={() => void createCategory()}
                            disabled={creatingCategory || !categoryName.trim()}
                            className="w-fit rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50">
                            {creatingCategory ? "Creating…" : "Create and select"}
                        </button>
                    </div>
                )}
            </div>
            </section>
            <button disabled={loading || categories.length === 0} className="rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50">
                {loading ? "Saving product…" : "Add product"}
            </button>
        </form>
    )
}
