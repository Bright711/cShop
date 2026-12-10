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
    mrp: string
    price: string
    category_id: string
    stock_quantity: string
}

const emptyProduct: ProductForm = {
    name: "",
    description: "",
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

    const onChangeHandler = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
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
        <form onSubmit={onSubmitHandler} className="mb-28 text-slate-600">
            <h1 className="text-2xl">Add New <span className="font-medium text-slate-800">Product</span></h1>
            <p className="mt-7">Product images (up to 4)</p>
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
            <label className="my-6 flex max-w-lg flex-col gap-2">
                Name
                <input name="name" value={productInfo.name} onChange={onChangeHandler} className="rounded border border-slate-200 p-2 px-4" required />
            </label>
            <label className="my-6 flex max-w-lg flex-col gap-2">
                Description
                <textarea name="description" value={productInfo.description} onChange={onChangeHandler} rows={5} className="resize-y rounded border border-slate-200 p-2 px-4" required />
            </label>
            <div className="grid max-w-lg gap-4 sm:grid-cols-3">
                <label className="flex flex-col gap-2">
                    List price
                    <input type="number" min="0.01" step="0.01" name="mrp" value={productInfo.mrp} onChange={onChangeHandler} className="rounded border border-slate-200 p-2" required />
                </label>
                <label className="flex flex-col gap-2">
                    Sale price
                    <input type="number" min="0.01" step="0.01" name="price" value={productInfo.price} onChange={onChangeHandler} className="rounded border border-slate-200 p-2" required />
                </label>
                <label className="flex flex-col gap-2">
                    Stock quantity
                    <input type="number" min="0" step="1" name="stock_quantity" value={productInfo.stock_quantity} onChange={onChangeHandler} className="rounded border border-slate-200 p-2" required />
                </label>
            </div>
            <div className="my-6 max-w-lg">
                <label className="block">
                    Category
                    <select
                        name="category_id"
                        value={productInfo.category_id}
                        onChange={(event) => setProductInfo({ ...productInfo, category_id: event.target.value })}
                        className="mt-2 w-full rounded border border-slate-200 p-2"
                        required
                    >
                        <option value="">Select a category</option>
                        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </select>
                </label>
                <button type="button" onClick={() => setShowCategoryForm((open) => !open)}
                    className="mt-2 text-sm font-medium text-emerald-800 underline">
                    {showCategoryForm ? "Cancel new category" : "Create a category"}
                </button>
                {showCategoryForm && (
                    <div className="mt-3 grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
                        <p className="text-sm text-slate-600">New categories are shared across the marketplace.</p>
                        <label className="grid gap-1 text-sm">
                            Category name
                            <input value={categoryName} onChange={(event) => setCategoryName(event.target.value)}
                                maxLength={100} className="rounded border border-slate-300 p-2" />
                        </label>
                        <label className="grid gap-1 text-sm">
                            Description (optional)
                            <textarea value={categoryDescription} onChange={(event) => setCategoryDescription(event.target.value)}
                                rows={2} className="resize-y rounded border border-slate-300 p-2" />
                        </label>
                        <button type="button" onClick={() => void createCategory()}
                            disabled={creatingCategory || !categoryName.trim()}
                            className="w-fit rounded bg-emerald-700 px-4 py-2 text-sm text-white disabled:opacity-50">
                            {creatingCategory ? "Creating…" : "Create and select"}
                        </button>
                    </div>
                )}
            </div>
            <button disabled={loading || categories.length === 0} className="mt-4 rounded bg-slate-800 px-6 py-2 text-white hover:bg-slate-900 disabled:opacity-50">
                {loading ? "Saving..." : "Add product"}
            </button>
        </form>
    )
}
