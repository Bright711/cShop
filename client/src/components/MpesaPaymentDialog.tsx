import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import { CheckCircle2, Clock3, X } from "lucide-react"
import toast from "react-hot-toast"
import { api } from "@/services/api"
import type { ApiPayment } from "@/types/ecommerce"

type Props = {
    orderId: string
    orderNumber: string
    total: string
    currency: string
    initialPhone: string
    onClose: () => void
    onSuccess: () => void
}

export default function MpesaPaymentDialog({
    orderId,
    orderNumber,
    total,
    currency,
    initialPhone,
    onClose,
    onSuccess,
}: Props) {
    const [phone, setPhone] = useState(initialPhone)
    const [payment, setPayment] = useState<ApiPayment | null>(null)
    const [starting, setStarting] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const reconcileInFlight = useRef(false)
    const lastReconcile = useRef(0)
    const startedAt = useRef(Date.now())

    const checkStatus = useCallback(async (): Promise<void> => {
        if (!payment || reconcileInFlight.current) return
        reconcileInFlight.current = true
        try {
            const latest = await api.get<ApiPayment>(`/payments/${payment.id}/`)
            setPayment(latest)
            const shouldReconcile = latest.status === "PENDING"
                && (latest.callback_received_at || Date.now() - startedAt.current >= 30000)
                && Date.now() - lastReconcile.current >= 20000
            if (shouldReconcile) {
                lastReconcile.current = Date.now()
                const reconciled = await api.post<ApiPayment>(`/payments/${payment.id}/reconcile/`)
                setPayment(reconciled)
            }
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Unable to check payment status.")
        } finally {
            reconcileInFlight.current = false
        }
    }, [payment])

    useEffect(() => {
        if (!payment || !["PENDING", "INITIATING"].includes(payment.status)) return
        const timer = window.setInterval((): void => {
            void checkStatus()
        }, 5000)
        return () => window.clearInterval(timer)
    }, [payment?.id, payment?.status, checkStatus])

    const payNow = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (starting) return
        setStarting(true)
        setError(null)
        setPayment(null)
        startedAt.current = Date.now()
        lastReconcile.current = 0
        try {
            const result = await api.post<ApiPayment>("/payments/initiate/", {
                order_id: orderId,
                phone_number: phone.trim(),
            })
            setPayment(result)
            if (result.status === "PENDING") {
                toast.success("Payment request sent. Check your phone for the M-Pesa prompt.")
            }
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Unable to start M-Pesa payment.")
        } finally {
            setStarting(false)
        }
    }

    const terminal = payment && ["SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED"].includes(payment.status)

    return (
        <div role="dialog" aria-modal="true" aria-labelledby="mpesa-title"
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
            <section className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
                <button type="button" aria-label="Close payment window" onClick={onClose}
                    className="absolute right-4 top-4 rounded-full p-2 text-slate-500 hover:bg-slate-100">
                    <X size={20} />
                </button>
                <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Secure M-Pesa payment</p>
                <h2 id="mpesa-title" className="mt-2 text-2xl font-semibold text-slate-900">
                    {payment?.status === "SUCCEEDED" ? "Payment confirmed" : "Pay for your order"}
                </h2>
                <div className="mt-5 rounded-xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-500">Order {orderNumber}</p>
                    <p className="mt-1 text-2xl font-semibold text-slate-900">{currency} {Number(total).toFixed(2)}</p>
                </div>

                {payment?.status === "SUCCEEDED" ? (
                    <div className="mt-6">
                        <div className="flex items-center gap-3 text-emerald-800">
                            <CheckCircle2 aria-hidden="true" size={24} />
                            <p className="font-semibold">Safaricom confirmed your payment.</p>
                        </div>
                        {payment.transaction_id && <p className="mt-3 text-sm text-slate-600">M-Pesa receipt: {payment.transaction_id}</p>}
                        {payment.transaction_at && <p className="mt-1 text-sm text-slate-600">Paid at: {new Date(payment.transaction_at).toLocaleString()}</p>}
                        <button type="button" onClick={onSuccess}
                            className="mt-6 w-full rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800">
                            View order confirmation
                        </button>
                    </div>
                ) : (
                    <>
                        <p className="mt-5 text-sm leading-6 text-slate-600">
                            Enter the Kenyan phone number registered with M-Pesa. We’ll send an STK Push to that phone.
                            Enter your M-Pesa PIN only in the official prompt on your phone. C-Shop will never ask for your PIN.
                        </p>
                        <form onSubmit={(event) => void payNow(event)} className="mt-5">
                            <label htmlFor="mpesa-phone" className="mb-1 block text-sm font-medium text-slate-700">
                                M-Pesa phone number
                            </label>
                            <input id="mpesa-phone" type="tel" inputMode="tel" autoComplete="tel"
                                placeholder="07XXXXXXXX, 01XXXXXXXX, or 254XXXXXXXXX"
                                value={phone} onChange={(event) => setPhone(event.target.value)}
                                disabled={Boolean(payment && !terminal)}
                                required className="w-full rounded-lg border border-slate-300 px-3 py-3 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100" />
                            {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
                            {payment?.status === "PENDING" && (
                                <div role="status" className="mt-4 flex gap-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
                                    <Clock3 size={20} className="mt-0.5 shrink-0" />
                                    <p>Payment request sent. Check your phone and authorize it with your PIN on the M-Pesa prompt. Waiting for verified payment status…</p>
                                </div>
                            )}
                            {payment?.status === "INITIATING" && (
                                <div role="status" className="mt-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
                                    {payment.failure_reason || "Waiting for Daraja to confirm the request. Do not submit another payment request yet."}
                                </div>
                            )}
                            {payment && ["FAILED", "CANCELLED", "EXPIRED"].includes(payment.status) && (
                                <p role="alert" className="mt-4 rounded-lg bg-red-50 p-4 text-sm text-red-800">
                                    {payment.failure_reason || `Payment ${payment.status.toLowerCase()}. You can try again.`}
                                </p>
                            )}
                            {payment?.status === "PENDING" && payment.callback_received_at && (
                                <p className="mt-3 text-xs text-slate-500">Verifying the result with Safaricom.</p>
                            )}
                            <button type="submit"
                                disabled={starting || Boolean(payment && !terminal) || !phone.trim()}
                                className="mt-5 w-full rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">
                                {starting ? "Sending request…" : payment && !terminal ? "Waiting for payment…" : terminal ? "Retry M-Pesa payment" : "Pay now"}
                            </button>
                        </form>
                    </>
                )}
            </section>
        </div>
    )
}
