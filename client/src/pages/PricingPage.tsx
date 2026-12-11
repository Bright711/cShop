
import { Link } from "react-router-dom";

export default function PricingPage() {
    return (
        <main className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">C-Shop Plus</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900">Membership plans</h1>
            <p className="mt-4 max-w-2xl leading-7 text-slate-600">
                C-Shop does not currently offer paid membership plans.
            </p>
            <section className="mt-10 max-w-xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
                <h2 className="text-xl font-semibold text-slate-900">C-Shop membership</h2>
                <p className="mt-3 text-slate-600">Shop the marketplace without a membership subscription.</p>
                <Link
                    className="mt-6 inline-flex rounded-lg bg-slate-900 px-5 py-3 font-medium text-white transition hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                    to="/shop"
                >
                    Continue shopping
                </Link>
            </section>
        </main>
    )
}