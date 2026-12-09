import { useEffect, useState, type FormEvent } from "react"
import { format } from "date-fns"
import { DeleteIcon } from "lucide-react"
import Loading from "@/components/Loading"
import toast from "react-hot-toast"
import { api, getAllPages } from "@/services/api"
import type { ApiCoupon } from "@/types/ecommerce"

type CouponForm = {
    code: string
    description: string
    discount_value: string
    minimum_order_amount: string
    valid_until: string
}

const initialForm: CouponForm = {
    code: "",
    description: "",
    discount_value: "",
    minimum_order_amount: "0",
    valid_until: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
}

export default function AdminCoupons() {
    const [coupons, setCoupons] = useState<ApiCoupon[]>([])
    const [form, setForm] = useState(initialForm)
    const [loading, setLoading] = useState(true)
    const [submitting, setSubmitting] = useState(false)

    const fetchCoupons = async () => {
        setCoupons(await getAllPages<ApiCoupon>("/admin/coupons/"))
    }

    useEffect(() => {
        void fetchCoupons()
            .catch((error: Error) => toast.error(error.message || "Unable to load coupons."))
            .finally(() => setLoading(false))
    }, [])

    const handleAddCoupon = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setSubmitting(true)
        try {
            const validUntil = new Date(`${form.valid_until}T23:59:59`)
            await api.post("/admin/coupons/", {
                code: form.code.trim().toUpperCase(),
                description: form.description.trim(),
                discount_type: "percent",
                discount_value: form.discount_value,
                minimum_order_amount: form.minimum_order_amount || "0",
                valid_from: new Date().toISOString(),
                valid_until: validUntil.toISOString(),
                is_active: true,
            })
            setForm(initialForm)
            await fetchCoupons()
            toast.success("Coupon created.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to create coupon.")
        } finally {
            setSubmitting(false)
        }
    }

    const deleteCoupon = async (code: string) => {
        if (!window.confirm(`Delete coupon ${code}?`)) return
        try {
            await api.delete(`/admin/coupons/${encodeURIComponent(code)}/`)
            setCoupons((current) => current.filter((coupon) => coupon.code !== code))
            toast.success("Coupon deleted.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to delete coupon.")
        }
    }

    if (loading) return <Loading />

    return (
        <div className="mb-40 text-slate-600">
            <form onSubmit={handleAddCoupon} className="max-w-lg text-sm">
                <h1 className="text-2xl">Manage <span className="font-medium text-slate-800">Coupons</span></h1>
                <label className="mt-4 block">
                    Coupon code
                    <input
                        type="text"
                        autoComplete="off"
                        className="mt-1 w-full rounded-md border border-slate-200 p-2 uppercase"
                        value={form.code}
                        onChange={(event) => setForm({ ...form, code: event.target.value })}
                        required
                    />
                </label>
                <label className="mt-3 block">
                    Description
                    <input
                        type="text"
                        className="mt-1 w-full rounded-md border border-slate-200 p-2"
                        value={form.description}
                        onChange={(event) => setForm({ ...form, description: event.target.value })}
                    />
                </label>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label>
                        Discount (%)
                        <input
                            type="number"
                            min="0.01"
                            max="100"
                            step="0.01"
                            className="mt-1 w-full rounded-md border border-slate-200 p-2"
                            value={form.discount_value}
                            onChange={(event) => setForm({ ...form, discount_value: event.target.value })}
                            required
                        />
                    </label>
                    <label>
                        Minimum order
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            className="mt-1 w-full rounded-md border border-slate-200 p-2"
                            value={form.minimum_order_amount}
                            onChange={(event) => setForm({ ...form, minimum_order_amount: event.target.value })}
                            required
                        />
                    </label>
                    <label className="sm:col-span-2">
                        Expiry date
                        <input
                            type="date"
                            min={new Date().toISOString().slice(0, 10)}
                            className="mt-1 w-full rounded-md border border-slate-200 p-2"
                            value={form.valid_until}
                            onChange={(event) => setForm({ ...form, valid_until: event.target.value })}
                            required
                        />
                    </label>
                </div>
                <button disabled={submitting} className="mt-4 rounded bg-slate-800 px-8 py-2 text-white hover:bg-slate-900 disabled:opacity-50">
                    {submitting ? "Creating..." : "Create coupon"}
                </button>
            </form>

            <section className="mt-14">
                <h2 className="text-2xl">Available <span className="font-medium text-slate-800">Coupons</span></h2>
                {coupons.length === 0 ? (
                    <p className="mt-4 rounded-lg border border-dashed border-slate-300 p-8 text-center">No coupons have been created.</p>
                ) : (
                    <div className="mt-4 max-w-5xl overflow-x-auto rounded-lg border border-slate-200">
                        <table className="min-w-full bg-white text-sm">
                            <thead className="bg-slate-50">
                                <tr>
                                    {["Code", "Description", "Discount", "Minimum", "Expires", "Usage", "Action"].map((heading) => (
                                        <th key={heading} className="px-4 py-3 text-left font-semibold">{heading}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {coupons.map((coupon) => (
                                    <tr key={coupon.code}>
                                        <td className="px-4 py-3 font-semibold text-slate-800">{coupon.code}</td>
                                        <td className="px-4 py-3">{coupon.description || "—"}</td>
                                        <td className="px-4 py-3">{coupon.discount_value}%</td>
                                        <td className="px-4 py-3">{coupon.minimum_order_amount}</td>
                                        <td className="px-4 py-3">{format(new Date(coupon.valid_until), "yyyy-MM-dd")}</td>
                                        <td className="px-4 py-3">{coupon.usage_count}{coupon.usage_limit ? ` / ${coupon.usage_limit}` : ""}</td>
                                        <td className="px-4 py-3">
                                            <button type="button" aria-label={`Delete coupon ${coupon.code}`} onClick={() => void deleteCoupon(coupon.code)} className="rounded p-1 text-red-600 hover:bg-red-50">
                                                <DeleteIcon aria-hidden="true" className="h-5 w-5" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    )
}
