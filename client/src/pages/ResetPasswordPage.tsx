import { useState, type FormEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import toast from "react-hot-toast"
import { api } from "@/services/api"

export default function ResetPasswordPage() {
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    const uid = searchParams.get("uid") ?? ""
    const token = searchParams.get("token") ?? ""
    const [password, setPassword] = useState("")
    const [confirmation, setConfirmation] = useState("")
    const [busy, setBusy] = useState(false)

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (password !== confirmation) {
            toast.error("Passwords do not match.")
            return
        }
        setBusy(true)
        try {
            await api.post("/auth/password/reset/confirm/", {
                uid,
                token,
                new_password: password,
            })
            toast.success("Password reset. You can now sign in.")
            navigate("/login")
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Unable to reset the password.")
        } finally {
            setBusy(false)
        }
    }

    return (
        <main className="mx-auto flex min-h-[65vh] max-w-xl flex-col justify-center px-6 py-16">
            <h1 className="text-center text-3xl font-semibold text-slate-900">Choose a new password</h1>
            {uid && token ? (
                <form onSubmit={(event) => void submit(event)} className="mt-8 space-y-4">
                    <label className="block text-sm font-medium text-slate-700">
                        New password
                        <input
                            type="password"
                            autoComplete="new-password"
                            minLength={8}
                            required
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                        />
                    </label>
                    <label className="block text-sm font-medium text-slate-700">
                        Confirm new password
                        <input
                            type="password"
                            autoComplete="new-password"
                            minLength={8}
                            required
                            value={confirmation}
                            onChange={(event) => setConfirmation(event.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                        />
                    </label>
                    <button disabled={busy} className="w-full rounded-lg bg-slate-900 px-4 py-3 font-medium text-white hover:bg-slate-700 disabled:opacity-50">
                        {busy ? "Updating..." : "Update password"}
                    </button>
                </form>
            ) : (
                <div className="mt-6 text-center">
                    <p className="text-slate-600">This reset link is incomplete. Request a new one to continue.</p>
                    <Link to="/login" className="mt-4 inline-block text-emerald-800 underline">Return to sign in</Link>
                </div>
            )}
        </main>
    )
}
