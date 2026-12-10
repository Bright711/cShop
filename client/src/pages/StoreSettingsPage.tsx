import { useEffect, useState, type FormEvent } from "react"
import toast from "react-hot-toast"
import Loading from "@/components/Loading"
import { api, getAllPages } from "@/services/api"
import { useAppSelector } from "@/lib/hooks"
import type { ManagedStore } from "@/types/ecommerce"

type SettingsForm = Pick<ManagedStore, "name" | "username" | "description" | "address" | "email" | "contact">

export default function StoreSettingsPage() {
    const user = useAppSelector((state) => state.auth.user)
    const [store, setStore] = useState<ManagedStore | null>(null)
    const [form, setForm] = useState<SettingsForm | null>(null)
    const [logo, setLogo] = useState<File | null>(null)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        void getAllPages<ManagedStore>("/stores/")
            .then((stores) => {
                const ownedStore = stores.find((item) => String(item.user.id) === String(user?.id))
                if (!ownedStore) {
                    toast.error("Your store details could not be found.")
                    return
                }
                setStore(ownedStore)
                setForm({
                    name: ownedStore.name,
                    username: ownedStore.username,
                    description: ownedStore.description,
                    address: ownedStore.address,
                    email: ownedStore.email,
                    contact: ownedStore.contact,
                })
            })
            .catch((error: Error) => toast.error(error.message || "Unable to load store settings."))
            .finally(() => setLoading(false))
    }, [user?.id])

    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (!store || !form || saving) return
        setSaving(true)
        try {
            const updated = logo
                ? await (() => {
                    const data = new FormData()
                    Object.entries(form).forEach(([key, value]) => data.append(key, value))
                    data.append("logo", logo)
                    return api.upload<ManagedStore>(`/stores/${store.id}/`, data, "PATCH")
                })()
                : await api.patch<ManagedStore>(`/stores/${store.id}/`, form)
            setStore(updated)
            setLogo(null)
            toast.success("Store settings saved.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to save store settings.")
        } finally {
            setSaving(false)
        }
    }

    if (loading) return <Loading />
    if (!store || !form) return <p role="alert" className="text-slate-600">Store settings are unavailable.</p>

    return (
        <section className="max-w-3xl">
            <h1 className="text-2xl font-semibold text-slate-800">Store settings</h1>
            <p className="mt-2 text-sm text-slate-600">Approval status: <span className="capitalize">{store.status}</span></p>
            <form onSubmit={(event) => void save(event)} className="mt-6 grid gap-4">
                {([
                    ["name", "Store name"],
                    ["username", "Store URL slug"],
                    ["description", "Description"],
                    ["address", "Location"],
                    ["email", "Contact email"],
                    ["contact", "Contact phone"],
                ] as const).map(([field, label]) => (
                    <label key={field} className="grid gap-1 text-sm font-medium text-slate-700">
                        {label}
                        {field === "description" || field === "address" ? (
                            <textarea required={field === "description"} rows={field === "description" ? 4 : 2}
                                value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })}
                                className="rounded-lg border border-slate-300 px-3 py-2" />
                        ) : (
                            <input required={field !== "contact"} type={field === "email" ? "email" : "text"}
                                value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })}
                                className="rounded-lg border border-slate-300 px-3 py-2" />
                        )}
                    </label>
                ))}
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Replace store logo
                    <input type="file" accept="image/jpeg,image/png,image/webp"
                        onChange={(event) => setLogo(event.target.files?.[0] ?? null)} />
                </label>
                <button disabled={saving} className="w-fit rounded-lg bg-slate-900 px-5 py-2.5 text-white disabled:opacity-50">
                    {saving ? "Saving…" : "Save settings"}
                </button>
            </form>
        </section>
    )
}
