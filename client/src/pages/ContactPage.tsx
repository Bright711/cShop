import { useState, type FormEvent } from "react"
import toast from "react-hot-toast"
import { api } from "@/services/api"

type ContactForm = {
    full_name: string
    email: string
    phone_number: string
    subject: string
    message: string
}

const initialForm: ContactForm = {
    full_name: "",
    email: "",
    phone_number: "",
    subject: "",
    message: "",
}

export default function ContactPage() {
    const [form, setForm] = useState(initialForm)
    const [submitting, setSubmitting] = useState(false)
    const [submitted, setSubmitted] = useState(false)

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (submitting) return
        setSubmitting(true)
        try {
            await api.post("/contact/", form)
            setSubmitted(true)
            setForm(initialForm)
            toast.success("Your message has been sent.")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to send your message. Please try again.")
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <main className="mx-auto min-h-[65vh] max-w-3xl px-6 py-14">
            <h1 className="text-3xl font-semibold text-slate-900">Contact us</h1>
            <p className="mt-3 text-slate-600">Send our team a message and we’ll get back to you.</p>
            {submitted && (
                <p role="status" className="mt-6 rounded-lg bg-emerald-50 p-4 text-emerald-800">
                    Thanks for reaching out. Your message was received.
                </p>
            )}
            <form onSubmit={(event) => void submit(event)} className="mt-8 grid gap-5">
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Full name
                    <input required maxLength={150} autoComplete="name" value={form.full_name}
                        onChange={(event) => setForm({ ...form, full_name: event.target.value })}
                        className="rounded-lg border border-slate-300 px-3 py-2.5" />
                </label>
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Email address
                    <input required type="email" maxLength={254} autoComplete="email" value={form.email}
                        onChange={(event) => setForm({ ...form, email: event.target.value })}
                        className="rounded-lg border border-slate-300 px-3 py-2.5" />
                </label>
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Phone number <span className="font-normal text-slate-500">(optional)</span>
                    <input type="tel" maxLength={32} autoComplete="tel" value={form.phone_number}
                        onChange={(event) => setForm({ ...form, phone_number: event.target.value })}
                        className="rounded-lg border border-slate-300 px-3 py-2.5" />
                </label>
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Subject
                    <input required maxLength={200} value={form.subject}
                        onChange={(event) => setForm({ ...form, subject: event.target.value })}
                        className="rounded-lg border border-slate-300 px-3 py-2.5" />
                </label>
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                    Message
                    <textarea required maxLength={5000} minLength={10} rows={6} value={form.message}
                        onChange={(event) => setForm({ ...form, message: event.target.value })}
                        className="resize-y rounded-lg border border-slate-300 px-3 py-2.5" />
                </label>
                <button type="submit" disabled={submitting}
                    className="w-fit rounded-lg bg-slate-900 px-6 py-3 font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60">
                    {submitting ? "Sending…" : "Send message"}
                </button>
            </form>
        </main>
    )
}
