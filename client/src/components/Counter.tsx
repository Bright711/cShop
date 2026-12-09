
import { addCartItem, removeCartItem, updateCartItem } from "@/lib/features/cart/cartSlice";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import toast from "react-hot-toast";

const Counter = ({ productId }: { productId: string }) => {

    const { cartItems } = useAppSelector(state => state.cart);
    const lineId = useAppSelector(state => state.cart.lineIds[productId]);
    const product = useAppSelector(state => state.product.list.find(item => item.id === productId));
    const user = useAppSelector(state => state.auth.user);

    const dispatch = useAppDispatch();

    const addToCartHandler = async () => {
        if (!user || !product) return;
        if (cartItems[productId] >= product.stock_quantity) {
            toast.error("No more stock is available.");
            return;
        }
        try {
            await dispatch(addCartItem({ product_id: productId, quantity: 1 })).unwrap();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not update your cart.");
        }
    }

    const removeFromCartHandler = async () => {
        if (!lineId) return;
        try {
            if (cartItems[productId] <= 1) {
                await dispatch(removeCartItem(lineId)).unwrap();
            } else {
                await dispatch(updateCartItem({ itemId: lineId, quantity: cartItems[productId] - 1 })).unwrap();
            }
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not update your cart.");
        }
    }

    return (
        <div className="inline-flex items-center gap-1 sm:gap-3 px-3 py-1 rounded border border-slate-200 max-sm:text-sm text-slate-600">
            <button type="button" aria-label="Decrease quantity" disabled={!cartItems[productId]} onClick={() => void removeFromCartHandler()} className="rounded p-1 select-none disabled:opacity-40">-</button>
            <output className="min-w-6 p-1 text-center" aria-label={`Quantity ${cartItems[productId] ?? 0}`}>{cartItems[productId] ?? 0}</output>
            <button type="button" aria-label="Increase quantity" disabled={!user || !product?.inStock || cartItems[productId] >= (product?.stock_quantity ?? 0)} onClick={() => void addToCartHandler()} className="rounded p-1 select-none disabled:opacity-40">+</button>
        </div>
    )
}

export default Counter