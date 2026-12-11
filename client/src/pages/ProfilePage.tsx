import { useEffect, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { setUser } from "@/lib/features/auth/authSlice";
import { api } from "@/services/api";
import type { ApiUser } from "@/types/ecommerce";

export default function ProfilePage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const [firstName, setFirstName] = useState(user?.first_name ?? "");
  const [lastName, setLastName] = useState(user?.last_name ?? "");
  const [phoneNumber, setPhoneNumber] = useState(user?.phone_number ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFirstName(user?.first_name ?? "");
    setLastName(user?.last_name ?? "");
    setPhoneNumber(user?.phone_number ?? "");
  }, [user]);

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || saving) return;
    setSaving(true);
    try {
      const updated = await api.patch<ApiUser>("/auth/profile/", {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone_number: phoneNumber.trim(),
      });
      dispatch(setUser(updated));
      toast.success("Profile updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto min-h-[60vh] max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Profile</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Your details</h1>
      <p className="mt-2 text-slate-600">Keep your contact information up to date.</p>
      <form onSubmit={(event) => void saveProfile(event)} className="mt-8 space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <label htmlFor="profile-email" className="mb-1 block text-sm font-medium text-slate-700">Email</label>
          <input id="profile-email" type="email" value={user?.email ?? ""} readOnly
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-600" />
          <p className="mt-1 text-xs text-slate-500">Email address cannot be changed here.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-first-name" className="mb-1 block text-sm font-medium text-slate-700">First name</label>
            <input id="profile-first-name" autoComplete="given-name" required maxLength={150} value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100" />
          </div>
          <div>
            <label htmlFor="profile-last-name" className="mb-1 block text-sm font-medium text-slate-700">Last name</label>
            <input id="profile-last-name" autoComplete="family-name" maxLength={150} value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100" />
          </div>
        </div>
        <div>
          <label htmlFor="profile-phone" className="mb-1 block text-sm font-medium text-slate-700">Phone number</label>
          <input id="profile-phone" type="tel" autoComplete="tel" maxLength={32} value={phoneNumber}
            onChange={(event) => setPhoneNumber(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100" />
        </div>
        <button type="submit" disabled={saving || !firstName.trim()}
          className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">
          {saving ? "Saving…" : "Save profile"}
        </button>
      </form>
    </main>
  );
}
