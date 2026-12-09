import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-[55vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
        404
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
        We couldn’t find that page
      </h1>
      <p className="mt-3 text-slate-600">
        The address may be incorrect, or the page may have moved.
      </p>
      <Link
        className="mt-8 rounded-lg bg-slate-900 px-5 py-3 font-medium text-white transition hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        to="/"
      >
        Go to the home page
      </Link>
    </main>
  );
}
