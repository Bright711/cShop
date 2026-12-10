import { useEffect, useState } from "react"
import Loading from "@/components/Loading"
import toast from "react-hot-toast"
import { api, getAllPages } from "@/services/api"

type ContactMessage = {
    id: number
    full_name: string
    email: string
    phone_number: string
    subject: string
    message: string
    status: "new" | "in_progress" | "resolved"
    created_at: string
}

const statuses: ContactMessage["status"][] = ["new", "in_progress", "resolved"]

export default function AdminContactMessagesPage() {
    const [messages, setMessages] = useState<ContactMessage[]>([])
    const [loading, setLoading] = useState(true)
    const [updating, setUpdating] = useState<number | null>(null)

    useEffect(() => {
        void getAllPages<ContactMessage>("/admin/contact-messages/")
            .then(setMessages)
            .catch((error: Error) => toast.error(error.message || "Unable to load contact messages."))
            .finally(() => setLoading(false))
    }, [])

    const updateStatus = async (id: number, status: ContactMessage["status"]) => {
        setUpdating(id)
        try {
            const updated = await api.patch<ContactMessage>(`/admin/contact-messages/${id}/`, { status })
            setMessages((current) => current.map((item) => item.id === id ? updated : item))
            toast.success("Message status updated.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to update message status.")
        } finally {
            setUpdating(null)
        }
    }

    if (loading) return <Loading />

    return (
        <section>
            <h1 className="text-2xl font-semibold text-slate-800">Contact messages</h1>
            {!messages.length ? (
                <p className="mt-6 rounded-lg border border-dashed border-slate-300 p-8 text-center text-slate-500">No contact messages yet.</p>
            ) : (
                <div className="mt-5 grid gap-4">
                    {messages.map((item) => (
                        <article key={item.id} className="rounded-lg border border-slate-200 bg-white p-5">
                            <div className="flex flex-wrap items-start justify-between gap-4">
                                <div>
                                    <h2 className="font-semibold text-slate-800">{item.subject}</h2>
                                    <p className="mt-1 text-sm text-slate-600">{item.full_name} · <a className="text-emerald-800 underline" href={`mailto:${item.email}`}>{item.email}</a></p>
                                    {item.phone_number && <p className="mt-1 text-sm text-slate-600">{item.phone_number}</p>}
                                    <time className="mt-1 block text-xs text-slate-500" dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>
                                </div>
                                <select aria-label={`Status for ${item.subject}`} value={item.status}
                                    disabled={updating === item.id}
                                    onChange={(event) => void updateStatus(item.id, event.target.value as ContactMessage["status"])}
                                    className="rounded border border-slate-300 px-3 py-2 text-sm">
                                    {statuses.map((status) => <option key={status} value={status}>{status.replace("_", " ")}</option>)}
                                </select>
                            </div>
                            <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.message}</p>
                        </article>
                    ))}
                </div>
            )}
        </section>
    )
}
