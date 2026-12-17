

import { addCartItem } from "@/lib/features/cart/cartSlice";
import { StarIcon, TagIcon, EarthIcon, CreditCardIcon, UserIcon, Heart } from "lucide-react";
import { useRouter } from "@/lib/navigation";
import { useEffect, useState } from "react";
import Image from "@/components/Image";
import Counter from "./Counter";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import type { ApiProduct } from "@/types/ecommerce";
import toast from "react-hot-toast";
import { api } from "@/services/api";

const ProductDetails = ({ product }: { product: ApiProduct }) => {

    const productId = product.id;
    const currency = import.meta.env.VITE_CURRENCY_SYMBOL || "KSh";

    const cart = useAppSelector(state => state.cart.cartItems);
    const dispatch = useAppDispatch();

    const router = useRouter()

    const [mainImage, setMainImage] = useState(product.images[0] || "");
    const [wishlistItemId, setWishlistItemId] = useState<string | null>(null);

    useEffect(() => {
        setMainImage(product.images[0] || "");
    }, [product.id, product.images]);

    const addToCartHandler = async () => {
        if (!user) {
            toast.error("Sign in to add items to your cart.");
            router.push("/login");
            return;
        }
        try {
            await dispatch(addCartItem({ product_id: productId, quantity: 1 })).unwrap();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not add this product.");
        }
    }

    const user = useAppSelector((state) => state.auth.user);

    useEffect(() => {
        let active = true;
        if (!user) {
            setWishlistItemId(null);
            return;
        }
        void api.get<{ id: string; product: ApiProduct }[]>("/wishlist/")
            .then((items) => {
                if (active) setWishlistItemId(items.find((item) => item.product.id === productId)?.id ?? null);
            })
            .catch((error: Error) => {
                if (active) toast.error(error.message || "Unable to load your wishlist.");
            });
        return () => { active = false; };
    }, [productId, user]);

    const toggleWishlist = async () => {
        if (!user) {
            toast.error("Sign in to save products.");
            router.push("/login");
            return;
        }
        try {
            if (wishlistItemId) {
                await api.delete(`/wishlist/items/${wishlistItemId}/`);
                setWishlistItemId(null);
                toast.success("Removed from your wishlist.");
            } else {
                const item = await api.post<{ id: string }>("/wishlist/items/", { product_id: productId });
                setWishlistItemId(item.id);
                toast.success("Added to your wishlist.");
            }
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to update your wishlist.");
        }
    };

    const averageRating = product.rating.length
        ? product.rating.reduce((acc, item) => acc + item.rating, 0) / product.rating.length
        : 0;
    
    return (
        <div className="flex max-lg:flex-col gap-12">
            <div className="flex max-sm:flex-col-reverse gap-3">
                <div className="flex sm:flex-col gap-3">
                    {product.images.map((image, index) => (
                        <button key={index} type="button" onClick={() => setMainImage(image)} className="bg-slate-100 flex items-center justify-center size-26 rounded-lg group cursor-pointer">
                            <Image src={image} className="group-hover:scale-103 group-active:scale-95 transition" alt="" width={45} height={45} />
                        </button>
                    ))}
                </div>
                <div className="flex justify-center items-center h-100 sm:size-113 bg-slate-100 rounded-lg ">
                    <Image src={mainImage} alt={`${product.name} product image`} width={250} height={250} />
                </div>
            </div>
            <div className="flex-1">
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-3xl font-semibold text-slate-800">{product.name}</h1>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${product.condition === "used" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                        {product.condition === "used" ? "Used" : "New"}
                    </span>
                </div>
                <div className='flex items-center mt-2'>
                    {Array(5).fill('').map((_, index) => (
                        <StarIcon key={index} size={14} className='text-transparent mt-0.5' fill={averageRating >= index + 1 ? "#00C950" : "#D1D5DB"} />
                    ))}
                    <p className="text-sm ml-3 text-slate-500">{product.rating.length} Reviews</p>
                </div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3 text-2xl font-semibold text-slate-800">
                        <p> {currency} {product.price} </p>
                        <p className="text-xl text-slate-500 line-through">{currency} {product.mrp}</p>
                    </div>
                    <button
                        type="button"
                        aria-pressed={Boolean(wishlistItemId)}
                        onClick={() => void toggleWishlist()}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                        <Heart aria-hidden="true" size={18} fill={wishlistItemId ? "currentColor" : "none"} />
                        {wishlistItemId ? "Saved" : "Save"}
                    </button>
                </div>
                <div className="flex items-center gap-2 text-slate-500">
                    <TagIcon size={14} />
                    <p>Save {product.mrp > 0 ? ((product.mrp - product.price) / product.mrp * 100).toFixed(0) : 0}% right now</p>
                </div>
                <div className="flex items-end gap-5 mt-10">
                    {
                        cart[productId] && (
                            <div className="flex flex-col gap-3">
                                <p className="text-lg text-slate-800 font-semibold">Quantity</p>
                                <Counter productId={productId} />
                            </div>
                        )
                    }
                    <button onClick={() => !cart[productId] ? void addToCartHandler() : router.push('/cart')} disabled={!product.inStock} className="bg-slate-800 text-white px-10 py-3 text-sm font-medium rounded hover:bg-slate-900 active:scale-95 transition disabled:cursor-not-allowed disabled:opacity-50">
                        {!product.inStock ? 'Out of stock' : !cart[productId] ? 'Add to Cart' : 'View Cart'}
                    </button>
                </div>
                <hr className="border-gray-300 my-5" />
                <div className="flex flex-col gap-4 text-slate-500">
                    <p className="flex gap-3"> <EarthIcon className="text-slate-400" /> Shipping calculated at checkout </p>
                    <p className="flex gap-3"> <CreditCardIcon className="text-slate-400" /> Payment options available at checkout </p>
                    <p className="flex gap-3"> <UserIcon className="text-slate-400" /> Stock rechecked before order confirmation </p>
                </div>

            </div>
        </div>
    )
}

export default ProductDetails