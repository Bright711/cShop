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
            <form onSubmit={onSubmitHandler} className="mx-auto flex max-w-7xl flex-col items-start gap-3 text-slate-600">
                <div>
                    <h1 className="text-3xl">Apply to open a <span className="font-medium text-slate-800">store</span></h1>
                    <p className="max-w-lg">Submit store details for administrator review. Store access is enabled only after approval.</p>
                </div>
                <label className="mt-6 cursor-pointer">
                    Store logo (optional)
                    <Image
                        src={logoPreview ?? assets.upload_area}
                        className="mt-2 h-16 w-16 rounded-lg object-cover"
                        alt="Store logo preview"
                        width={150}
                        height={100}
                    />
                    <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload store logo" onChange={(event) => setStoreInfo({ ...storeInfo, logo: event.target.files?.[0] ?? null })} hidden />
                </label>
                <label className="mt-3 w-full max-w-lg">
                    Store username
                    <input name="username" value={storeInfo.username} onChange={onChangeHandler} type="text" autoComplete="off" className="mt-1 w-full rounded border border-slate-300 p-2" required />
                </label>
                <label className="w-full max-w-lg">
                    Store name
                    <input name="name" value={storeInfo.name} onChange={onChangeHandler} className="mt-1 w-full rounded border border-slate-300 p-2" required />
                </label>
                <label className="w-full max-w-lg">
                    Description
                    <textarea name="description" value={storeInfo.description} onChange={onChangeHandler} rows={4} className="mt-1 w-full resize-y rounded border border-slate-300 p-2" required />
                </label>
                <label className="w-full max-w-lg">
                    Contact email
                    <input name="email" value={storeInfo.email} onChange={onChangeHandler} type="email" className="mt-1 w-full rounded border border-slate-300 p-2" required />
                </label>
                <label className="w-full max-w-lg">
                    Contact number
                    <input name="contact" value={storeInfo.contact} onChange={onChangeHandler} type="tel" className="mt-1 w-full rounded border border-slate-300 p-2" required />
                </label>
                <label className="w-full max-w-lg">
                    Store address
                    <textarea name="address" value={storeInfo.address} onChange={onChangeHandler} rows={3} className="mt-1 w-full resize-y rounded border border-slate-300 p-2" required />
                </label>
                <button disabled={loading} className="mt-5 rounded bg-slate-800 px-12 py-2 text-white hover:bg-slate-900 disabled:opacity-50">
                    {loading ? "Submitting..." : "Submit application"}
                </button>
            </form>
        </div>
    )
}
