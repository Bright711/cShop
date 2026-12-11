import { Eye, EyeOff, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import BrandLogo from "@/components/BrandLogo";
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
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<"login" | "register" | "reset">(
    () => searchParams.get("mode") === "register" ? "register" : "login",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (mode === "register" && password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "reset") {
        await api.post("/auth/password/reset/", { email });
        toast.success("If that account exists, a reset link has been sent.");
        setMode("login");
        return;
      }
      const user = mode === "register"
        ? await register({
          name: name.trim(),
          email,
          password,
          phone_number: phoneNumber.trim() || undefined,
        })
        : await login(email, password);
      dispatch(setUser(user));
      const returnTo = (location.state as { from?: string } | null)?.from || searchParams.get("next");
      const shopApplicationRequested = returnTo === "/create-store";
      const destination = shopApplicationRequested && user.role === "seller"
        ? "/store"
        : shopApplicationRequested && (user.role === "staff" || user.role === "admin")
          ? "/admin"
          : returnTo || "/";
      navigate(destination, { replace: true });
      toast.success(mode === "register" ? "Welcome to C-Shop." : "Signed in.");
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

  const title = mode === "register"
    ? "Create your account"
    : mode === "reset"
      ? "Reset your password"
      : "Welcome back";

  return (
    <main className="bg-slate-50 px-4 py-10 sm:px-6 sm:py-16">
      <div className="mx-auto grid min-h-[620px] max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="relative hidden overflow-hidden bg-emerald-800 p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div aria-hidden="true" className="absolute -right-28 -top-20 size-96 rounded-full border-[48px] border-white/5" />
          <div className="relative">
            <BrandLogo className="text-3xl text-white [&_span]:text-emerald-200" />
            <p className="mt-10 max-w-sm text-3xl font-semibold leading-tight">
              Everyday shopping, from stores worth discovering.
            </p>
            <p className="mt-4 max-w-sm leading-7 text-emerald-100">
              Sign in to manage your cart, follow your orders, and shop with independent merchants.
            </p>
          </div>
          <div className="relative space-y-4 text-sm text-emerald-50">
            <p className="flex items-center gap-3"><ShoppingBag aria-hidden="true" size={18} /> Products from independent stores</p>
            <p className="flex items-center gap-3"><ShieldCheck aria-hidden="true" size={18} /> Secure account and checkout</p>
            <p className="flex items-center gap-3"><Store aria-hidden="true" size={18} /> A marketplace for shoppers and sellers</p>
          </div>
        </aside>

        <section className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-14">
          <BrandLogo className="mb-8 text-3xl lg:hidden" />
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
            {mode === "reset" ? "Account recovery" : mode === "register" ? "Join C-Shop" : "Your C-Shop account"}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {mode === "reset"
              ? "Enter the email address linked to your account."
              : mode === "register"
                ? searchParams.get("next") === "/create-store"
                  ? "Create your account to submit a shop application. Merchant dashboard access is available after approval."
                  : "Create an account to shop, save products, and track your orders."
                : searchParams.get("next") === "/create-store"
                  ? "Sign in to continue to your shop application. Approved merchants can access their dashboard."
                  : "Sign in to manage your cart, addresses, and orders."}
          </p>

          <form onSubmit={(event) => void handleSubmit(event)} className="mt-8 space-y-5">
            {mode === "register" && (
              <>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="account-name">Full name <span className="text-emerald-700">*</span></label>
                  <input id="account-name" autoComplete="name" required maxLength={150} value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="w-full border border-slate-300 px-4 py-3 transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-50" placeholder="Your full name" />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="account-phone">Phone number <span className="font-normal text-slate-500">(optional)</span></label>
                  <input id="account-phone" type="tel" autoComplete="tel" value={phoneNumber}
                    onChange={(event) => setPhoneNumber(event.target.value)}
                    className="w-full border border-slate-300 px-4 py-3 transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-50" placeholder="07XX XXX XXX" />
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="account-email">Email address <span className="text-emerald-700">*</span></label>
              <input id="account-email" type="email" autoComplete="email" required value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full border border-slate-300 px-4 py-3 transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-50" placeholder="you@example.com" />
            </div>

            {mode !== "reset" && (
              <>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="account-password">Password <span className="text-emerald-700">*</span></label>
                  <div className="relative">
                    <input id="account-password" type={showPassword ? "text" : "password"}
                      autoComplete={mode === "register" ? "new-password" : "current-password"}
                      minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)}
                      className="w-full border border-slate-300 px-4 py-3 pr-12 transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-50"
                      placeholder={mode === "register" ? "At least 8 characters" : "Enter your password"} />
                    <button type="button" aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute inset-y-0 right-0 inline-flex min-h-0 items-center justify-center px-4 text-slate-500 hover:text-emerald-800">
                      {showPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
                    </button>
                  </div>
                  {mode === "register" && <p className="mt-1.5 text-xs text-slate-500">Use at least 8 characters. Your password is checked securely by C-Shop.</p>}
                </div>
                {mode === "register" && (
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="account-confirm-password">Confirm password <span className="text-emerald-700">*</span></label>
                    <input id="account-confirm-password" type={showPassword ? "text" : "password"}
                      autoComplete="new-password" minLength={8} required value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      className="w-full border border-slate-300 px-4 py-3 transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-50" placeholder="Enter your password again" />
                    {confirmPassword && password !== confirmPassword && <p role="alert" className="mt-1.5 text-sm text-red-700">Passwords do not match.</p>}
                  </div>
                )}
              </>
            )}

            {mode === "login" && (
              <div className="flex justify-end">
                <button type="button" onClick={() => setMode("reset")} className="text-sm font-medium text-emerald-800 hover:text-emerald-900">
                  Forgot password?
                </button>
              </div>
            )}

            <button disabled={busy || (mode === "register" && password !== confirmPassword)}
              className="w-full rounded-xl bg-emerald-700 px-5 py-3.5 font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
              {busy ? "Please wait…" : mode === "register" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
            {mode === "login" && <>New to C-Shop? <button type="button" onClick={() => setMode("register")} className="font-semibold text-emerald-800 hover:text-emerald-900">Create an account</button></>}
            {mode === "register" && <>Already have an account? <button type="button" onClick={() => setMode("login")} className="font-semibold text-emerald-800 hover:text-emerald-900">Sign in</button></>}
            {mode === "reset" && <>Remembered it? <button type="button" onClick={() => setMode("login")} className="font-semibold text-emerald-800 hover:text-emerald-900">Back to sign in</button></>}
          </div>
          <Link className="mt-6 text-center text-sm text-slate-500 transition hover:text-slate-800" to="/">Return to shopping</Link>
        </section>
      </div>
    </main>
  );
}
