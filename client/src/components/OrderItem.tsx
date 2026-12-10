
import Image from "@/components/Image";
import { DotIcon } from "lucide-react";
import { useAppSelector } from "@/lib/hooks";
import Rating from "./Rating";
import { useState } from "react";
import RatingModal from "./RatingModal";
import type { ApiOrder } from "@/types/ecommerce";
import { assets } from "@/assets/assets";
import MpesaPaymentDialog from "@/components/MpesaPaymentDialog";

type RatingModalData = { orderId: string; productId: string; orderNumber: string };

const OrderItem = ({ order, onPaid }: { order: ApiOrder; onPaid?: () => void }) => {

    const currency = import.meta.env.VITE_CURRENCY_SYMBOL || "KSh";
    const [ratingModal, setRatingModal] = useState<RatingModalData | null>(null);
    const [showMpesa, setShowMpesa] = useState(false);

    const { ratings } = useAppSelector(state => state.rating);

    return (
        <>
            <tr className="text-sm">
                <td className="text-left">
                    <div className="flex flex-col gap-6">
                        {order.orderItems.map((item) => (
                            <div key={item.id} className="flex items-center gap-4">
                                <div className="w-20 aspect-square bg-slate-100 flex items-center justify-center rounded-md">
                                    <Image
                                        className="h-14 w-auto"
                                        src={item.product.images[0] || assets.product_img1}
                                        alt={item.product_name}
                                        width={50}
                                        height={50}
                                    />
                                </div>
                                <div className="flex flex-col justify-center text-sm">
                                    <p className="font-medium text-slate-600 text-base">{item.product.name}</p>
                                    <p>{currency} {item.price} Qty : {item.quantity} </p>
                                    <p className="mb-1">{new Date(order.created_at).toDateString()}</p>
                                    <div>
                                        {item.productId && (ratings.find(rating => order.id === rating.orderId && item.productId === rating.productId)
                                            ? <Rating value={ratings.find(rating => order.id === rating.orderId && item.productId === rating.productId)!.rating} />
                                            : order.status === "DELIVERED" && <button onClick={() => setRatingModal({
                                                orderId: order.id,
                                                productId: item.productId!,
                                                orderNumber: order.order_number,
                                            })} className="text-green-700 hover:bg-green-50 transition">Rate Product</button>)}
                                    </div>
                                    {ratingModal && <RatingModal ratingModal={ratingModal} setRatingModal={setRatingModal} />}
                                </div>
                            </div>
                        ))}
                    </div>
                </td>

                <td className="text-center max-md:hidden">{currency} {Number(order.total).toFixed(2)}</td>

                <td className="text-left max-md:hidden">
                    <p>{order.address.name}, {order.address.street},</p>
                    <p>{order.address.city}, {order.address.state}, {order.address.zip}, {order.address.country},</p>
                    <p>{order.address.phone}</p>
                </td>

                <td className="text-left space-y-2 text-sm max-md:hidden">
                    <div
                        className={`flex items-center justify-center gap-1 rounded-full p-1 ${order.status === 'PROCESSING'
                            ? 'text-yellow-500 bg-yellow-100'
                            : order.status === 'DELIVERED'
                                ? 'text-green-500 bg-green-100'
                                : 'text-slate-500 bg-slate-100'
                            }`}
                    >
                        <DotIcon size={10} className="scale-250" />
                        {order.status.split('_').join(' ').toLowerCase()}
                    </div>
                    {order.paymentMethod === "MPESA" && !order.isPaid && order.status !== "CANCELLED" && (
                        <button type="button" onClick={() => setShowMpesa(true)}
                            className="w-full rounded-lg border border-emerald-700 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50">
                            {order.payment_status === "FAILED" ? "Retry M-Pesa payment" : "Complete M-Pesa payment"}
                        </button>
                    )}
                    <p className="text-center text-xs text-slate-500">
                        Payment: {order.isPaid ? "paid" : order.payment_status.toLowerCase()}
                    </p>
                </td>
            </tr>
            {/* Mobile */}
            <tr className="md:hidden">
                <td colSpan={5}>
                    <p>{order.address.name}, {order.address.street}</p>
                    <p>{order.address.city}, {order.address.state}, {order.address.zip}, {order.address.country}</p>
                    <p>{order.address.phone}</p>
                    <br />
                    <div className="flex items-center">
                        <span className='text-center mx-auto px-6 py-1.5 rounded bg-green-100 text-green-700' >
                            {order.status.replace(/_/g, ' ').toLowerCase()}
                        </span>
                    </div>
                    {order.paymentMethod === "MPESA" && !order.isPaid && order.status !== "CANCELLED" && (
                        <button type="button" onClick={() => setShowMpesa(true)}
                            className="mt-3 w-full rounded-lg border border-emerald-700 px-3 py-2 text-sm text-emerald-800">
                            {order.payment_status === "FAILED" ? "Retry M-Pesa payment" : "Complete M-Pesa payment"}
                        </button>
                    )}
                </td>
            </tr>
            <tr>
                <td colSpan={4}>
                    <div className="border-b border-slate-300 w-6/7 mx-auto" />
                </td>
            </tr>
            {showMpesa && (
                <MpesaPaymentDialog
                    orderId={order.id}
                    orderNumber={order.order_number}
                    total={order.total}
                    currency={order.currency === "KES" ? "KSh" : currency}
                    initialPhone={order.address.phone}
                    onClose={() => setShowMpesa(false)}
                    onSuccess={() => {
                        setShowMpesa(false);
                        onPaid?.();
                    }}
                />
            )}
        </>
    )
}

export default OrderItem