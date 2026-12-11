import { ChevronDown, Heart, Menu, Search, ShoppingCart, Store, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Link from "@/components/Link";
import BrandLogo from "@/components/BrandLogo";
import { useAppSelector } from "@/lib/hooks";
import useSignOut from "@/lib/useSignOut";

const links = [
  { label: "Home", href: "/" },
  { label: "Shop", href: "/shop" },
  { label: "Categories", href: "/shop?browse=categories" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const cartCount = useAppSelector((state) => state.cart.total);
  const user = useAppSelector((state) => state.auth.user);
  const signOut = useSignOut();
  const isCategoriesPage = location.pathname === "/shop"
    && new URLSearchParams(location.search).get("browse") === "categories";
  const firstName = user?.first_name.trim() || user?.name.trim().split(/\s+/)[0] || "Account";
  const canCreateShop = !user || user.role === "customer" || user.role === "seller";
  const shopHref = !user ? "/login?next=%2Fcreate-store" : user.role === "seller" ? "/store" : "/create-store";
  const shopLabel = user?.role === "seller" ? "Merchant dashboard" : "Create a shop";

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!accountOpen) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) {
        setAccountOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountOpen]);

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
      className="flex min-w-0 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-100"
    >
      <label className="sr-only" htmlFor={inputId}>Search products</label>
      <Search aria-hidden="true" size={18} className="shrink-0 text-emerald-700" />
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

  const isActive = (href: string) => {
    if (href === "/shop?browse=categories") return isCategoriesPage;
    if (href === "/shop") return location.pathname.startsWith("/shop") && !isCategoriesPage;
    return location.pathname === href;
  };

  const linkClass = (href: string) =>
    `rounded-md px-2 py-2 text-sm font-medium transition hover:text-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
      isActive(href) ? "text-emerald-800" : "text-slate-600"
    }`;

  const closeMenu = () => setMenuOpen(false);

  return (
    <nav aria-label="Main navigation" className="relative z-40 border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <BrandLogo className="text-[1.8rem] leading-none" />

        <div className="hidden items-center gap-1 xl:flex">
          {links.map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              className={linkClass(href)}
              aria-current={isActive(href) ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="hidden min-w-44 max-w-sm flex-1 xl:block">{searchForm("desktop-product-search")}</div>

        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          <Link
            href="/cart"
            aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
            className="relative inline-flex size-10 items-center justify-center rounded-full text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <ShoppingCart aria-hidden="true" size={21} />
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-emerald-700 px-1 text-[11px] font-semibold text-white">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
            <span className="sr-only">Cart</span>
          </Link>

          <div className="hidden items-center gap-3 xl:flex">
            {canCreateShop && (
              <Link
                href={shopHref}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:border-emerald-300 hover:bg-emerald-100"
              >
                <Store aria-hidden="true" size={16} />
                {shopLabel}
              </Link>
            )}
            <Link
              href="/wishlist"
              aria-label="Wishlist"
              aria-current={location.pathname === "/wishlist" ? "page" : undefined}
              className="inline-flex size-10 items-center justify-center rounded-full text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <Heart aria-hidden="true" size={20} />
            </Link>
            {user ? (
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                  aria-controls="customer-account-menu"
                  onClick={() => setAccountOpen((open) => !open)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-semibold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  {firstName}
                  <ChevronDown aria-hidden="true" size={16} className={`transition-transform ${accountOpen ? "rotate-180" : ""}`} />
                </button>
                {accountOpen && (
                  <div
                    id="customer-account-menu"
                    role="menu"
                    aria-label="Account options"
                    className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg"
                  >
                    <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-emerald-800">My Account</p>
                    <Link href="/account" role="menuitem" className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-emerald-50 hover:text-emerald-800">Account overview</Link>
                    <Link href="/orders" role="menuitem" className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-emerald-50 hover:text-emerald-800">My Orders</Link>
                    <Link href="/profile" role="menuitem" className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-emerald-50 hover:text-emerald-800">Profile</Link>
                    {user.role === "seller" && <Link href="/store" role="menuitem" className="block rounded-lg px-3 py-2 text-sm text-emerald-800 hover:bg-emerald-50">Merchant dashboard</Link>}
                    {(user.role === "staff" || user.role === "admin") && <Link href="/admin" role="menuitem" className="block rounded-lg px-3 py-2 text-sm text-emerald-800 hover:bg-emerald-50">Admin platform</Link>}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setAccountOpen(false); void signOut(); }}
                      className="mt-1 w-full rounded-lg border-t border-slate-100 px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:text-emerald-800">Login</Link>
                <Link href="/login?mode=register" className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">Register</Link>
              </div>
            )}
          </div>

          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 xl:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div id="mobile-navigation" className="space-y-3 border-t border-slate-200 bg-white px-4 py-4 shadow-lg sm:px-6 xl:hidden">
          {searchForm("mobile-product-search")}
          <div className="grid gap-1">
            {links.map(({ label, href }) => (
              <Link
                key={href}
                href={href}
                className={linkClass(href)}
                aria-current={isActive(href) ? "page" : undefined}
                onClick={closeMenu}
              >
                {label}
              </Link>
            ))}
            <Link
              href="/wishlist"
              className={linkClass("/wishlist")}
              aria-current={location.pathname === "/wishlist" ? "page" : undefined}
              onClick={closeMenu}
            >
              Wishlist
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
            {user ? (
              <>
                <Link href="/account" onClick={closeMenu} className="rounded-lg border border-slate-200 px-3 py-2.5 text-center text-sm font-medium text-slate-700 hover:border-emerald-700 hover:text-emerald-800">My Account</Link>
                <Link href="/orders" onClick={closeMenu} className="rounded-lg border border-slate-200 px-3 py-2.5 text-center text-sm font-medium text-slate-700 hover:border-emerald-700 hover:text-emerald-800">My Orders</Link>
                <Link href="/profile" onClick={closeMenu} className="rounded-lg border border-slate-200 px-3 py-2.5 text-center text-sm font-medium text-slate-700 hover:border-emerald-700 hover:text-emerald-800">Profile</Link>
                {user.role === "seller" && <Link href="/store" onClick={closeMenu} className="rounded-lg border border-slate-200 px-3 py-2.5 text-center text-sm font-medium text-emerald-800">Merchant dashboard</Link>}
                {(user.role === "staff" || user.role === "admin") && <Link href="/admin" onClick={closeMenu} className="rounded-lg border border-slate-200 px-3 py-2.5 text-center text-sm font-medium text-emerald-800">Admin platform</Link>}
                <button type="button" onClick={() => { closeMenu(); void signOut(); }}
                  className="col-span-2 rounded-lg bg-emerald-700 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800">Sign out</button>
              </>
            ) : (
              <>
                <Link href="/login" className="rounded-lg border border-emerald-700 px-3 py-2.5 text-center text-sm font-semibold text-emerald-800" onClick={closeMenu}>Login</Link>
                <Link href="/login?mode=register" className="rounded-lg bg-emerald-700 px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-emerald-800" onClick={closeMenu}>Register</Link>
              </>
            )}
          </div>
          {canCreateShop && user?.role !== "seller" && (
            <Link
              href={shopHref}
              onClick={closeMenu}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-3 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
            >
              <Store aria-hidden="true" size={17} />
              Create a shop
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
