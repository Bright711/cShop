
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
        <form role="dialog" aria-modal="true" aria-labelledby="address-modal-title" onSubmit={handleSubmit} className="fixed inset-0 z-50 flex h-screen items-center justify-center bg-white/60 backdrop-blur">
            <div className="flex flex-col gap-5 text-slate-700 w-full max-w-sm mx-6">
                <h2 id="address-modal-title" className="text-3xl ">Add New <span className="font-semibold">Address</span></h2>
                <input aria-label="Full name" name="name" onChange={handleAddressChange} value={address.name} className="p-2 px-4 outline-none border border-slate-200 rounded w-full" type="text" placeholder="Enter your name" required />
                <input aria-label="Email address" name="email" onChange={handleAddressChange} value={address.email} className="p-2 px-4 outline-none border border-slate-200 rounded w-full" type="email" placeholder="Email address" required />
                <input aria-label="Street address" name="street" onChange={handleAddressChange} value={address.street} className="p-2 px-4 outline-none border border-slate-200 rounded w-full" type="text" placeholder="Street" required />
                <div className="flex gap-4">
                    <input aria-label="City" name="city" onChange={handleAddressChange} value={address.city} className="p-2 px-4 outline-none border border-slate-200 rounded w-full" type="text" placeholder="City" required />
                    <input aria-label="State or region" name="state" onChange={handleAddressChange} value={address.state} className="p-2 px-4 outline-none border border-slate-200 rounded w-full" type="text" placeholder="State" required />
                </div>
                <div className="flex gap-4">
                    <input aria-label="Postal code" name="zip" onChange={handleAddressChange} value={address.zip} className="p-2 px-4 outline-none border border-slate-200 rounded w-full" type="text" inputMode="numeric" autoComplete="postal-code" placeholder="Postal code" required />
                    <input aria-label="Country" name="country" onChange={handleAddressChange} value={address.country} className="p-2 px-4 outline-none border border-slate-200 rounded w-full" type="text" placeholder="Country" required />
                </div>
                <input aria-label="Phone number" name="phone" onChange={handleAddressChange} value={address.phone} className="p-2 px-4 outline-none border border-slate-200 rounded w-full" type="tel" autoComplete="tel" placeholder="Phone" required />
                <button disabled={saving} className="bg-slate-800 text-white text-sm font-medium py-2.5 rounded-md hover:bg-slate-900 active:scale-95 transition-all disabled:opacity-50">{saving ? "SAVING…" : "SAVE ADDRESS"}</button>
            </div>
            <button type="button" aria-label="Close address form" className="absolute right-5 top-5 rounded p-2 text-slate-500 hover:text-slate-700" onClick={() => setShowAddressModal(false)}>
                <XIcon aria-hidden="true" size={24} />
            </button>
        </form>
    )
}

export default AddressModal