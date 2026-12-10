import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import Image from "@/components/Image"
import Loading from "@/components/Loading"
import { useAppDispatch, useAppSelector } from "@/lib/hooks"
import { addCartItem } from "@/lib/features/cart/cartSlice"
import { api } from "@/services/api"
import type { ApiWishlistItem } from "@/types/ecommerce"
import toast from "react-hot-toast"

export default function WishlistPage() {
    const user = useAppSelector((state) => state.auth.user)
    const dispatch = useAppDispatch()
    const [items, setItems] = useState<ApiWishlistItem[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        if (!user) {
            setItems([])
            setLoading(false)
            return
        }
        let active = true
        setLoading(true)
        void api.get<ApiWishlistItem[]>("/wishlist/")
            .then((result) => { if (active) setItems(result) })
            .catch((error: Error) => toast.error(error.message || "Unable to load your wishlist."))
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [user])

    const removeItem = async (itemId: string) => {
        try {
            await api.delete(`/wishlist/items/${itemId}/`)
            setItems((current) => current.filter((item) => item.id !== itemId))
            toast.success("Removed from your wishlist.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to remove the item.")
        }
    }

    const addToCart = async (productId: string) => {
        try {
            await dispatch(addCartItem({ product_id: productId, quantity: 1 })).unwrap()
            toast.success("Added to cart.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to add this product to cart.")
        }
    }

    if (loading) return <Loading />

    return (
        <main className="mx-auto min-h-[65vh] max-w-7xl px-6 py-12">
            <h1 className="text-3xl font-semibold text-slate-900">Your wishlist</h1>
            {!user ? (
                <div className="mt-8 rounded-lg border border-dashed border-slate-300 p-8 text-center">
                    <p className="text-slate-600">Sign in to view your saved products.</p>
                    <Link to="/login" className="mt-4 inline-block rounded-lg bg-slate-900 px-5 py-3 text-white">Sign in</Link>
                </div>
            ) : items.length === 0 ? (
                <div className="mt-8 rounded-lg border border-dashed border-slate-300 p-8 text-center">
                    <p className="text-slate-600">You have not saved any products yet.</p>
                    <Link to="/shop" className="mt-4 inline-block rounded-lg bg-slate-900 px-5 py-3 text-white">Browse products</Link>
                </div>
            ) : (
                <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map(({ id, product }) => (
                        <li key={id} className="flex flex-col rounded-lg border border-slate-200 bg-white p-4">
                            <Link to={`/product/${product.id}`} className="flex items-center gap-4">
                                <Image src={product.images[0]} alt={product.name} width={96} height={96} className="h-24 w-24 rounded bg-slate-100 object-cover" />
                                <span>
                                    <span className="block font-medium text-slate-800">{product.name}</span>
                                    <span className="mt-1 block text-slate-600">{import.meta.env.VITE_CURRENCY_SYMBOL || "KSh"} {Number(product.price).toFixed(2)}</span>
                                    {!product.inStock && <span className="mt-1 block text-sm text-red-700">Out of stock</span>}
                                </span>
                            </Link>
                            <div className="mt-4 flex gap-2">
                                <button
                                    type="button"
                                    disabled={!product.inStock}
                                    onClick={() => void addToCart(product.id)}
                                    className="flex-1 rounded bg-slate-900 px-3 py-2 text-sm text-white hover:bg-slate-700 disabled:opacity-50"
                                >
                                    Add to cart
                                </button>
                                <button type="button" onClick={() => void removeItem(id)} className="rounded border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                                    Remove
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </main>
    )
}
