import { PlusIcon, SquarePenIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import AddressModal from "./AddressModal";
import { useAppSelector } from "@/lib/hooks";
import type { ApiAddress, ApiOrder } from "@/types/ecommerce";
import { api } from "@/services/api";
import toast from "react-hot-toast";
import MpesaPaymentDialog from "@/components/MpesaPaymentDialog";

type CouponPreview = {
  code: string;
  description: string;
  discount_amount: string;
};

const OrderSummary = () => {
    const navigate = useNavigate();
    const currency = import.meta.env.VITE_CURRENCY_SYMBOL || "KSh";
    const addressList = useAppSelector(state => state.address.list);
    const user = useAppSelector(state => state.auth.user);
    const cart = useAppSelector(state => state.cart);

    const [paymentMethod, setPaymentMethod] = useState<"COD" | "MPESA">("COD");
    const [selectedAddress, setSelectedAddress] = useState<ApiAddress | null>(null);
    const [showAddressModal, setShowAddressModal] = useState(false);
    const [couponCodeInput, setCouponCodeInput] = useState("");
    const [coupon, setCoupon] = useState<CouponPreview | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [changingAddress, setChangingAddress] = useState(false);
    const [deliveryNote, setDeliveryNote] = useState("");
    const [mpesaOrder, setMpesaOrder] = useState<ApiOrder | null>(null);
    const idempotencyKey = useRef<string | null>(null);

    useEffect(() => {
        if (!selectedAddress) {
            setSelectedAddress(addressList.find((address) => address.is_default) || addressList[0] || null);
        }
    }, [addressList, selectedAddress]);

    const handleCouponCode = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        try {
            const result = await api.post<CouponPreview & Record<string, unknown>>(
                "/coupons/validate/",
                { code: couponCodeInput.trim().toUpperCase() },
            );
            setCoupon(result);
            setCouponCodeInput("");
            toast.success("Coupon applied.");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Coupon is invalid.");
        }
    };

    const placeOrder = async () => {
        if (!user) {
            toast.error("Sign in before placing your order.");
            navigate("/login");
            return;
        }
        if (!selectedAddress) {
            toast.error("Add or select a delivery address.");
            return;
        }
        setSubmitting(true);
        idempotencyKey.current ??= crypto.randomUUID();
        try {
            const order = await api.post<ApiOrder>(
                "/orders/checkout/",
                {
                    address_id: selectedAddress.id,
                    payment_method: paymentMethod,
                    coupon_code: coupon?.code || "",
                    delivery_note: deliveryNote.trim(),
                },
                { "Idempotency-Key": idempotencyKey.current },
            );
            idempotencyKey.current = null;
            if (paymentMethod === "MPESA") {
                setMpesaOrder(order);
                return;
            }
            toast.success(`Order ${order.order_number} placed. Payment is due on delivery.`);
            navigate("/orders");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Order could not be placed.");
        } finally {
            setSubmitting(false);
        }
    };

    const subtotal = Number(cart.subtotal);
    const shipping = Number(cart.shippingEstimate);
    const discount = Number(coupon?.discount_amount || 0);
    const total = Math.max(0, subtotal + shipping - discount);

    return (
        <div className='w-full max-w-lg lg:max-w-[340px] bg-slate-50/30 border border-slate-200 text-slate-600 text-sm rounded-xl p-7'>
            <h2 className='text-xl font-medium text-slate-800'>Order Summary</h2>
            <fieldset className="mt-4">
                <legend className='text-slate-500 text-xs mb-2'>Payment method</legend>
                <label className='flex gap-2 items-center'>
                    <input type="radio" name="payment" value="COD" onChange={() => setPaymentMethod("COD")} checked={paymentMethod === "COD"} />
                    Cash on delivery
                </label>
                <label className='flex gap-2 items-center mt-2'>
                    <input type="radio" name="payment" value="MPESA" onChange={() => setPaymentMethod("MPESA")} checked={paymentMethod === "MPESA"} />
                    M-Pesa (STK Push)
                </label>
            </fieldset>
            <div className='my-4 py-4 border-y border-slate-200'>
                <p className='text-slate-500'>Delivery address</p>
                {selectedAddress && !changingAddress ? (
                    <div>
                        <div className='flex gap-2 items-center mt-2'>
                            <p>{selectedAddress.name}, {selectedAddress.street}, {selectedAddress.city}, {selectedAddress.state} {selectedAddress.zip}</p>
                            <button type="button" aria-label="Change delivery address" onClick={() => setChangingAddress(true)} className="shrink-0">
                                <SquarePenIcon size={18} />
                            </button>
                        </div>
                        <label htmlFor="delivery-note" className="mb-4 block text-slate-600">
                            Delivery instructions <span className="text-xs text-slate-500">(optional)</span>
                            <textarea id="delivery-note" value={deliveryNote}
                                onChange={(event) => setDeliveryNote(event.target.value)}
                                maxLength={500} rows={2}
                                placeholder="Add a note for the courier"
                                className="mt-2 w-full resize-y rounded border border-slate-300 p-2" />
                        </label>
                    </div>
                ) : (
                    <div>
                        {addressList.length > 0 && (
                            <select aria-label="Select delivery address" className='border border-slate-300 p-2 w-full my-3 rounded'
                                value={selectedAddress?.id || ""} onChange={(event) => {
                                    setSelectedAddress(addressList.find((address) => address.id === event.target.value) || null);
                                    setChangingAddress(false);
                                }}>
                                {!selectedAddress && <option value="">Select an address</option>}
                                {addressList.map((address) => (
                                    <option key={address.id} value={address.id}>
                                        {address.name}, {address.city}, {address.state}, {address.zip}
                                    </option>
                                ))}
                            </select>
                        )}
                        <button type='button' className='flex items-center gap-1 text-slate-700 mt-1' onClick={() => setShowAddressModal(true)}>
                            Add address <PlusIcon size={18} />
                        </button>
                    </div>
                )}
            </div>
            <div className='pb-4 border-b border-slate-200'>
                <div className='flex justify-between'>
                    <div className='flex flex-col gap-1 text-slate-500'>
                        <p>Subtotal:</p>
                        <p>Shipping:</p>
                        {coupon && <p>Discount:</p>}
                    </div>
                    <div className='flex flex-col gap-1 font-medium text-right'>
                        <p>{currency} {subtotal.toFixed(2)}</p>
                        <p>{shipping === 0 ? "Free" : `${currency} ${shipping.toFixed(2)}`}</p>
                        {coupon && <p>-{currency} {discount.toFixed(2)}</p>}
                    </div>
                </div>
                {!coupon ? (
                    <form onSubmit={handleCouponCode} className='flex justify-center gap-3 mt-3'>
                        <label className="sr-only" htmlFor="coupon-code">Coupon code</label>
                        <input id="coupon-code" onChange={(e) => setCouponCodeInput(e.target.value)} value={couponCodeInput}
                            type="text" placeholder='Coupon code' className='border border-slate-300 p-1.5 rounded w-full outline-none' />
                        <button disabled={!couponCodeInput.trim()} className='bg-slate-700 text-white px-3 rounded disabled:opacity-50'>Apply</button>
                    </form>
                ) : (
                    <div className='w-full flex items-center justify-between gap-2 text-xs mt-2'>
                        <p>Code: <span className='font-semibold ml-1'>{coupon.code}</span> {coupon.description}</p>
                        <button type="button" aria-label="Remove coupon" onClick={() => setCoupon(null)} className="hover:text-red-700">
                            <XIcon size={18} />
                        </button>
                    </div>
                )}
            </div>
            <div className='flex justify-between py-4 font-medium'>
                <p>Total estimate:</p>
                <p>{currency} {total.toFixed(2)}</p>
            </div>
            <p className="mb-3 text-xs text-slate-500">The server recalculates the final total, discount, shipping, and stock at checkout.</p>
            <button type="button" disabled={submitting || cart.items.length === 0 || !user}
                onClick={() => void placeOrder()}
                className='w-full rounded bg-slate-800 py-2.5 text-white hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50'>
                {submitting ? "Processing…" : !user ? "Sign in to place order" : "Place order"}
            </button>
            {showAddressModal && (
                <AddressModal
                    setShowAddressModal={setShowAddressModal}
                    onSaved={(address: ApiAddress) => setSelectedAddress(address)}
                />
            )}
            {mpesaOrder && (
                <MpesaPaymentDialog
                    orderId={mpesaOrder.id}
                    orderNumber={mpesaOrder.order_number}
                    total={mpesaOrder.total}
                    currency={import.meta.env.VITE_CURRENCY_SYMBOL || "KSh"}
                    initialPhone={selectedAddress?.phone ?? ""}
                    onClose={() => {
                        setMpesaOrder(null);
                        navigate("/orders");
                    }}
                    onSuccess={() => {
                        setMpesaOrder(null);
                        navigate("/orders");
                    }}
                />
            )}
        </div>
    );
};

export default OrderSummary;
