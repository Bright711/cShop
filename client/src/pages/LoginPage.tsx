import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAppDispatch } from "@/lib/hooks";
import { setUser } from "@/lib/features/auth/authSlice";
import { fetchCart } from "@/lib/features/cart/cartSlice";
import { fetchAddresses } from "@/lib/features/address/addressSlice";
import { api } from "@/services/api";
import { login, register } from "@/services/authService";

export default function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "reset") {
        await api.post("/auth/password/reset/", { email });
        toast.success("If that account exists, a reset link has been sent.");
        setMode("login");
        return;
      }
      const user = mode === "register"
        ? await register({ name, email, password })
        : await login(email, password);
      dispatch(setUser(user));
      const returnTo = (location.state as { from?: string } | null)?.from;
      navigate(returnTo || "/", { replace: true });
      toast.success(mode === "register" ? "Account created." : "Signed in.");
      void Promise.all([
        dispatch(fetchCart()).unwrap(),
        dispatch(fetchAddresses()).unwrap(),
      ]).catch((error: unknown) => {
        toast.error(
          error instanceof Error
            ? `Signed in, but account data could not be loaded: ${error.message}`
            : "Signed in, but account data could not be loaded.",
        );
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[65vh] max-w-xl flex-col justify-center px-6 py-16">
      <h1 className="text-center text-3xl font-semibold tracking-tight text-slate-900">
        {mode === "register" ? "Create your account" : mode === "reset" ? "Reset your password" : "Sign in"}
      </h1>
      <p className="mt-3 text-center leading-7 text-slate-600">
        {mode === "reset" ? "We’ll email a reset link if the account exists." : "Sign in to manage your cart, addresses, and orders."}
      </p>
      <form onSubmit={(event) => void handleSubmit(event)} className="mt-8 space-y-4">
        {mode === "register" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="account-name">Full name</label>
            <input id="account-name" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </div>
        )}
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="account-email">Email</label>
          <input id="account-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
        </div>
        {mode !== "reset" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="account-password">Password</label>
            <input id="account-password" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"}
              minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </div>
        )}
        <button disabled={busy} className="w-full rounded-lg bg-slate-900 px-4 py-3 font-medium text-white hover:bg-slate-700 disabled:opacity-50">
          {busy ? "Please wait…" : mode === "register" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}
        </button>
      </form>
      <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-emerald-800">
        {mode === "login" && <button type="button" onClick={() => setMode("register")}>Create account</button>}
        {mode === "register" && <button type="button" onClick={() => setMode("login")}>Already registered? Sign in</button>}
        {mode !== "reset" && <button type="button" onClick={() => setMode("reset")}>Forgot password?</button>}
        {mode === "reset" && <button type="button" onClick={() => setMode("login")}>Back to sign in</button>}
      </div>
      <Link className="mx-auto mt-8 text-sm text-slate-500 hover:text-slate-800" to="/">Return to the store</Link>
    </main>
  );
}
