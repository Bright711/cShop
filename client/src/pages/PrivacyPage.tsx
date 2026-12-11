import { Link } from "react-router-dom";

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
        Privacy
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900">
        Your information
      </h1>
      <p className="mt-5 leading-7 text-slate-600">
        C-Shop uses the account, delivery, and order details you provide to
        operate the marketplace and fulfil purchases. Card or M-Pesa PIN
        details are never requested through this website. M-Pesa PIN entry
        happens only in Safaricom’s official prompt on your phone.
      </p>
      <Link className="mt-8 inline-flex font-medium text-emerald-800 underline" to="/contact">
        Contact us with a privacy question
      </Link>
    </main>
  );
}
