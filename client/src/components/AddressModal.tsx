
import { XIcon } from "lucide-react"
import { useState, type ChangeEvent, type Dispatch, type FormEvent, type SetStateAction } from "react"
import { createAddress } from "@/lib/features/address/addressSlice"
import { useAppDispatch } from "@/lib/hooks"
import type { ApiAddress } from "@/types/ecommerce"
import toast from "react-hot-toast"

type AddressForm = {
    name: string;
    email: string;
    street: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    phone: string;
};

const AddressModal = ({ setShowAddressModal, onSaved }: {
    setShowAddressModal: Dispatch<SetStateAction<boolean>>;
    onSaved: (address: ApiAddress) => void;
}) => {

    const dispatch = useAppDispatch()
    const [saving, setSaving] = useState(false)
    const [address, setAddress] = useState<AddressForm>({
        name: '',
        email: '',
        street: '',
        city: '',
        state: '',
        zip: '',
        country: '',
        phone: ''
    })

    const handleAddressChange = (e: ChangeEvent<HTMLInputElement>) => {
        setAddress({
            ...address,
            [e.target.name]: e.target.value
        })
    }

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setSaving(true)
        try {
            const savedAddress = await dispatch(createAddress(address)).unwrap()
            onSaved(savedAddress)
            setShowAddressModal(false)
            toast.success("Address saved.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not save your address.")
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-sm">
            <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="address-modal-title"
                onSubmit={handleSubmit}
                className="relative my-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-8"
            >
                <button
                    type="button"
                    aria-label="Close address form"
                    className="absolute right-4 top-4 rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                    onClick={() => setShowAddressModal(false)}
                >
                    <XIcon aria-hidden="true" size={20} />
                </button>
                <p className="text-sm font-medium text-emerald-700">Delivery details</p>
                <h2 id="address-modal-title" className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Add a new address</h2>
                <p className="mt-2 text-sm text-slate-500">Save a delivery address to use during checkout.</p>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <label className="grid gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
                        Full name
                        <input autoComplete="name" name="name" onChange={handleAddressChange} value={address.name} className="w-full" type="text" placeholder="Name on the delivery" required />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
                        Email address
                        <input autoComplete="email" name="email" onChange={handleAddressChange} value={address.email} className="w-full" type="email" placeholder="you@example.com" required />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
                        Street address
                        <input autoComplete="street-address" name="street" onChange={handleAddressChange} value={address.street} className="w-full" type="text" placeholder="Street and building" required />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                        City
                        <input autoComplete="address-level2" name="city" onChange={handleAddressChange} value={address.city} className="w-full" type="text" required />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                        County / region
                        <input autoComplete="address-level1" name="state" onChange={handleAddressChange} value={address.state} className="w-full" type="text" required />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                        Postal code
                        <input autoComplete="postal-code" name="zip" onChange={handleAddressChange} value={address.zip} className="w-full" type="text" inputMode="numeric" required />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                        Country
                        <input autoComplete="country-name" name="country" onChange={handleAddressChange} value={address.country} className="w-full" type="text" required />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
                        Phone number
                        <input autoComplete="tel" name="phone" onChange={handleAddressChange} value={address.phone} className="w-full" type="tel" required />
                    </label>
                </div>
                <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <button type="button" onClick={() => setShowAddressModal(false)} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50">
                        Cancel
                    </button>
                    <button disabled={saving} className="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800">
                        {saving ? "Saving address…" : "Save address"}
                    </button>
                </div>
            </form>
        </div>
    )
}

export default AddressModal