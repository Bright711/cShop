import { ArrowRight, ClipboardList, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useAppSelector } from "@/lib/hooks";

export default function CustomerAccountPage() {
  const user = useAppSelector((state) => state.auth.user);

  return (
    <main className="mx-auto min-h-[60vh] max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">My Account</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        Welcome, {user?.first_name || user?.name || "back"}
      </h1>
      <p className="mt-2 text-slate-600">Manage your profile and keep track of your C-Shop orders.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link
          to="/orders"
          className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
        >
          <ClipboardList aria-hidden="true" size={24} className="text-emerald-700" />
          <h2 className="mt-4 font-semibold text-slate-900">My Orders</h2>
          <p className="mt-1 text-sm text-slate-600">View order status, payment, and purchase details.</p>
          <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-emerald-800">
            View orders <ArrowRight aria-hidden="true" size={16} className="transition group-hover:translate-x-1" />
          </span>
        </Link>
        <Link
          to="/profile"
          className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
        >
          <UserRound aria-hidden="true" size={24} className="text-emerald-700" />
          <h2 className="mt-4 font-semibold text-slate-900">Profile</h2>
          <p className="mt-1 text-sm text-slate-600">Update the name and phone number on your account.</p>
          <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-emerald-800">
            Edit profile <ArrowRight aria-hidden="true" size={16} className="transition group-hover:translate-x-1" />
          </span>
        </Link>
      </div>
    </main>
  );
}
