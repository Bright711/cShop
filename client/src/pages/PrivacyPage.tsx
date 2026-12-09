import { Link } from "react-router-dom";

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
        Privacy
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900">
        Preview data only
      </h1>
      <p className="mt-5 leading-7 text-slate-600">
        This GoCart preview has no authentication or connected backend. Do not
        submit sensitive personal, payment, or account information. Changes
        made in the interface are not sent to a service or saved as an order.
      </p>
      <Link className="mt-8 inline-flex font-medium text-emerald-800 underline" to="/">
        Return to GoCart
      </Link>
    </main>
  );
}
