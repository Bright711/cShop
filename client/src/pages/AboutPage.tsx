import { Link } from "react-router-dom";

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 sm:py-24">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
        About GoCart
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
        A simpler place to shop and sell.
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
        GoCart is a multi-vendor storefront concept for discovering products
        from independent sellers. This preview demonstrates the customer,
        seller, and admin experiences using sample data.
      </p>
      <Link
        className="mt-8 inline-flex rounded-lg bg-slate-900 px-5 py-3 font-medium text-white transition hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        to="/shop"
      >
        Browse products
      </Link>
    </main>
  );
}
