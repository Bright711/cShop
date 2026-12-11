import { useEffect, useState, type ChangeEvent, type FormEvent } from "react"
import { assets } from "@/assets/assets"
import Image from "@/components/Image"
import toast from "react-hot-toast"
import { api } from "@/services/api"

type StoreForm = {
    name: string
    username: string
    description: string
    email: string
    contact: string
    address: string
    logo: File | null
}

const emptyForm: StoreForm = {
    name: "",
    username: "",
    description: "",
    email: "",
    contact: "",
    address: "",
    logo: null,
}

export default function CreateStore() {
    const [storeInfo, setStoreInfo] = useState(emptyForm)
    const [logoPreview, setLogoPreview] = useState<string | null>(null)
    const [submitted, setSubmitted] = useState(false)
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (!storeInfo.logo) {
            setLogoPreview(null)
            return
        }
        const preview = URL.createObjectURL(storeInfo.logo)
        setLogoPreview(preview)
        return () => URL.revokeObjectURL(preview)
    }, [storeInfo.logo])

    const onChangeHandler = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setStoreInfo((current) => ({ ...current, [event.target.name]: event.target.value }))
    }

    const onSubmitHandler = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setLoading(true)
        try {
            const formData = new FormData()
            formData.append("name", storeInfo.name)
            formData.append("username", storeInfo.username)
            formData.append("description", storeInfo.description)
            formData.append("email", storeInfo.email)
            formData.append("contact", storeInfo.contact)
            formData.append("address", storeInfo.address)
            if (storeInfo.logo) formData.append("logo", storeInfo.logo)
            await api.upload("/stores/", formData)
            setSubmitted(true)
            toast.success("Store application submitted.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to submit your store application.")
        } finally {
            setLoading(false)
        }
    }

    if (submitted) {
        return (
            <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
                <h1 className="text-3xl font-semibold text-slate-800">Application submitted</h1>
                <p className="mt-3 max-w-xl text-slate-500">Your store details are saved and awaiting administrator review. You can sign in to check the application status.</p>
            </div>
        )
    }

    return (
        <div className="mx-6 my-16 min-h-[70vh]">
            <form onSubmit={onSubmitHandler} className="mx-auto max-w-4xl space-y-6 text-slate-600">
                <header className="mb-8">
                    <p className="text-sm font-medium text-emerald-700">Merchant onboarding</p>
                    <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Apply to open a store</h1>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Share your store details for administrator review. Store selling access is enabled only after approval.</p>
                </header>
                <section className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                    <h2 className="text-base font-semibold text-slate-900">Store identity</h2>
                    <label className="flex w-fit cursor-pointer items-center gap-4 rounded-xl border border-dashed border-slate-300 p-4 transition hover:border-emerald-400 hover:bg-emerald-50/40">
                        <Image
                            src={logoPreview ?? assets.upload_area}
                            className="size-16 rounded-xl object-cover"
                            alt={logoPreview ? "Store logo preview" : "Choose a store logo"}
                            width={150}
                            height={100}
                        />
                        <span className="grid gap-1">
                            <span className="text-sm font-medium text-slate-800">Store logo <span className="font-normal text-slate-500">(optional)</span></span>
                            <span className="text-xs text-slate-500">JPG, PNG or WebP</span>
                        </span>
                        <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload store logo" onChange={(event) => setStoreInfo({ ...storeInfo, logo: event.target.files?.[0] ?? null })} hidden />
                    </label>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <label className="grid gap-2 text-sm font-medium text-slate-700">
                            Store name
                            <input name="name" value={storeInfo.name} onChange={onChangeHandler} autoComplete="organization" placeholder="Your store name" className="w-full" required />
                        </label>
                        <label className="grid gap-2 text-sm font-medium text-slate-700">
                            Store username
                            <input name="username" value={storeInfo.username} onChange={onChangeHandler} type="text" autoComplete="off" placeholder="your-store" className="w-full" required />
                        </label>
                    </div>
                    <label className="grid gap-2 text-sm font-medium text-slate-700">
                        Store description
                        <textarea name="description" value={storeInfo.description} onChange={onChangeHandler} rows={4} placeholder="Tell customers what your store offers." className="w-full resize-y py-3" required />
                    </label>
                </section>
                <section className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-7">
                    <h2 className="text-base font-semibold text-slate-900 sm:col-span-2">Contact and location</h2>
                    <label className="grid gap-2 text-sm font-medium text-slate-700">
                        Contact email
                        <input name="email" value={storeInfo.email} onChange={onChangeHandler} type="email" autoComplete="email" placeholder="store@example.com" className="w-full" required />
                    </label>
                    <label className="grid gap-2 text-sm font-medium text-slate-700">
                        Contact number
                        <input name="contact" value={storeInfo.contact} onChange={onChangeHandler} type="tel" autoComplete="tel" placeholder="07XX XXX XXX" className="w-full" required />
                    </label>
                    <label className="grid gap-2 text-sm font-medium text-slate-700 sm:col-span-2">
                        Store address
                        <textarea name="address" value={storeInfo.address} onChange={onChangeHandler} rows={3} autoComplete="street-address" placeholder="Town, county or physical address" className="w-full resize-y py-3" required />
                    </label>
                </section>
                <button disabled={loading} className="rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50">
                    {loading ? "Submitting application…" : "Submit application"}
                </button>
            </form>
        </div>
    )
}
