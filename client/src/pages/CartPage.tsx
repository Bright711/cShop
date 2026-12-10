
import Counter from "@/components/Counter";
import OrderSummary from "@/components/OrderSummary";
import PageTitle from "@/components/PageTitle";
import { removeCartItem } from "@/lib/features/cart/cartSlice";
import { Trash2Icon } from "lucide-react";
import Image from "@/components/Image";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";

export default function Cart() {

    const currency = import.meta.env.VITE_CURRENCY_SYMBOL || "KSh";
    
    const { items, status } = useAppSelector(state => state.cart);
    const user = useAppSelector(state => state.auth.user);

    const dispatch = useAppDispatch();

    const handleDeleteItemFromCart = async (itemId: string) => {
        try {
            await dispatch(removeCartItem(itemId)).unwrap();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not remove this item.");
        }
    }

    if (status === "loading") {
        return <div className="min-h-[60vh] flex items-center justify-center text-slate-500" role="status">Loading your cart…</div>;
    }

    if (!user) {
        return (
            <div className="min-h-[70vh] mx-6 flex flex-col items-center justify-center gap-4 text-slate-500">
                <h1 className="text-2xl sm:text-4xl font-semibold">Sign in to view your cart</h1>
                <Link className="rounded-lg bg-slate-900 px-5 py-3 font-medium text-white hover:bg-slate-700" to="/login">
                    Sign in
                </Link>
            </div>
        );
    }

    return items.length > 0 ? (
        <div className="min-h-screen mx-6 text-slate-800">

            <div className="max-w-7xl mx-auto ">
                {/* Title */}
                <PageTitle heading="My Cart" text="items in your cart" linkText="Add more" />

                <div className="flex items-start justify-between gap-5 max-lg:flex-col">

                    <table className="w-full max-w-4xl text-slate-600 table-auto">
                        <thead>
                            <tr className="max-sm:text-sm">
                                <th className="text-left">Product</th>
                                <th>Quantity</th>
                                <th>Total Price</th>
                                <th className="max-md:hidden">Remove</th>
                            </tr>
                        </thead>
                        <tbody>
                            {
                                items.map((item) => (
                                    <tr key={item.id} className="space-x-2">
                                        <td className="flex gap-3 my-4">
                                            <div className="flex gap-3 items-center justify-center bg-slate-100 size-18 rounded-md">
                                                        <Image src={item.product.images[0] || "/favicon.ico"} className="h-14 w-auto" alt={item.product.name} width={45} height={45} />
                                            </div>
                                            <div>
                                                        <p className="max-sm:text-sm">{item.product.name}</p>
                                                        <p className="text-xs text-slate-500">{item.product.category}</p>
                                                        <p>{currency} {item.product.price}</p>
                                            </div>
                                        </td>
                                        <td className="text-center">
                                                    <Counter productId={item.product.id} />
                                        </td>
                                                <td className="text-center">{currency} {(item.product.price * item.quantity).toLocaleString()}</td>
                                        <td className="text-center max-md:hidden">
                                                    <button aria-label={`Remove ${item.product.name} from cart`} onClick={() => void handleDeleteItemFromCart(item.id)} className=" text-red-500 hover:bg-red-50 p-2.5 rounded-full active:scale-95 transition-all">
                                                <Trash2Icon size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            }
                        </tbody>
                    </table>
                    <OrderSummary />
                </div>
            </div>
        </div>
    ) : (
        <div className="min-h-[80vh] mx-6 flex flex-col items-center justify-center gap-4 text-slate-500">
            <h1 className="text-2xl sm:text-4xl font-semibold">Your cart is empty</h1>
            <Link className="rounded-lg bg-slate-900 px-5 py-3 font-medium text-white hover:bg-slate-700" to="/shop">
                Browse products
            </Link>
        </div>
    )
}