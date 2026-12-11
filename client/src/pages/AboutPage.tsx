import { Link } from "react-router-dom";

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 sm:py-24">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
        About C-Shop
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
        A simpler place to shop and sell.
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
        C-Shop brings independent stores together in one marketplace. Browse
        products, manage your orders, and shop with secure payment options.
      </p>
      <Link
        className="mt-8 inline-flex rounded-lg bg-emerald-700 px-5 py-3 font-medium text-white transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        to="/shop"
      >
        Browse products
      </Link>
    </main>
  );
}
