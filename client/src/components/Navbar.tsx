import { Menu, Search, ShoppingCart, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Link from "@/components/Link";
import { useAppSelector } from "@/lib/hooks";
import { useAppDispatch } from "@/lib/hooks";
import { setUser } from "@/lib/features/auth/authSlice";
import { logout } from "@/services/authService";
import toast from "react-hot-toast";

const links = [
  { label: "Home", href: "/" },
  { label: "Shop", href: "/shop" },
  { label: "About", href: "/about" },
];

export default function Navbar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const cartCount = useAppSelector((state) => state.cart.total);
  const user = useAppSelector((state) => state.auth.user);
  const dispatch = useAppDispatch();

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign out.");
    } finally {
      dispatch(setUser(null));
      navigate("/");
    }
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = search.trim();
    if (!query) return;
    navigate(`/shop?${new URLSearchParams({ search: query })}`);
    setMenuOpen(false);
  };

  const searchForm = (inputId: string) => (
    <form
      onSubmit={handleSearch}
      role="search"
      className="flex min-w-0 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-100"
    >
      <label className="sr-only" htmlFor={inputId}>
        Search products
      </label>
      <Search aria-hidden="true" size={18} className="shrink-0 text-slate-500" />
      <input
        id={inputId}
        className="w-full min-w-0 bg-transparent outline-none placeholder:text-slate-500"
        type="search"
        placeholder="Search products"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
    </form>
  );

  const linkClass = (href: string) =>
    `rounded-md px-2 py-2 text-sm font-medium transition hover:text-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
      pathname === href || (href === "/shop" && pathname.startsWith("/shop"))
        ? "text-emerald-800"
        : "text-slate-600"
    }`;

  return (
    <nav aria-label="Main navigation" className="relative border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-6">
        <Link
          href="/"
          className="shrink-0 text-3xl font-semibold tracking-tight text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          aria-label="GoCart home"
        >
          <span className="text-emerald-700">go</span>cart
          <span className="text-emerald-700">.</span>
        </Link>

        <div className="hidden items-center gap-3 lg:flex">
          {links.map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              className={linkClass(href)}
              aria-current={pathname === href || (href === "/shop" && pathname.startsWith("/shop")) ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
          <Link
            href="mailto:contact@example.com"
            className="rounded-md px-2 py-2 text-sm font-medium text-slate-600 transition hover:text-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Contact
          </Link>
        </div>

        <div className="hidden min-w-48 max-w-xs flex-1 xl:flex">{searchForm("desktop-product-search")}</div>

        <div className="hidden items-center gap-3 sm:flex">
          <Link
            href="/cart"
            className="inline-flex items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-slate-700 transition hover:text-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <ShoppingCart aria-hidden="true" size={19} />
            Cart
            {cartCount > 0 && (
              <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-xs text-white" aria-label={`${cartCount} items`}>
                {cartCount}
              </span>
            )}
          </Link>
          {user ? (
            <div className="flex items-center gap-2">
              <Link href="/wishlist" className="text-sm font-medium text-slate-700">Wishlist</Link>
              <Link href="/orders" className="text-sm font-medium text-slate-700">{user.name}</Link>
              <button type="button" onClick={() => void handleLogout()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Sign out</button>
            </div>
          ) : (
            <Link href="/login" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900">
              Sign in
            </Link>
          )}
        </div>

        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 lg:hidden"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {menuOpen && (
        <div id="mobile-navigation" className="space-y-3 border-t border-slate-200 px-5 py-4 lg:hidden">
          {searchForm("mobile-product-search")}
          <div className="grid gap-1">
            {links.map(({ label, href }) => (
              <Link
                key={href}
                href={href}
                className={linkClass(href)}
                aria-current={pathname === href || (href === "/shop" && pathname.startsWith("/shop")) ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </Link>
            ))}
            <Link
              href="mailto:contact@example.com"
              className="rounded-md px-2 py-2 text-sm font-medium text-slate-600"
              onClick={() => setMenuOpen(false)}
            >
              Contact
            </Link>
            <div className="mt-2 flex gap-2">
              <Link
                href="/cart"
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700"
                onClick={() => setMenuOpen(false)}
              >
                <ShoppingCart aria-hidden="true" size={18} /> Cart ({cartCount})
              </Link>
              {user ? (
                <>
                  <Link href="/wishlist" onClick={() => setMenuOpen(false)} className="flex flex-1 items-center justify-center rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700">Wishlist</Link>
                  <button type="button" onClick={() => { setMenuOpen(false); void handleLogout(); }}
                    className="flex flex-1 items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white">Sign out</button>
                </>
              ) : (
                <Link href="/login" className="flex flex-1 items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white" onClick={() => setMenuOpen(false)}>
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
