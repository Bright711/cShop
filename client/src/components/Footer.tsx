import { ArrowUpRight, Mail } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import Link from "@/components/Link";

const linkGroups = [
  {
    title: "Explore",
    links: [
      { label: "Home", href: "/" },
      { label: "Shop", href: "/shop" },
      { label: "Categories", href: "/shop?browse=categories" },
      { label: "About C-Shop", href: "/about" },
    ],
  },
  {
    title: "Your account",
    links: [
      { label: "My orders", href: "/orders" },
      { label: "Wishlist", href: "/wishlist" },
      { label: "Profile", href: "/profile" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Contact us", href: "/contact" },
      { label: "Privacy", href: "/privacy" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div>
            <BrandLogo className="text-3xl" />
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-600">
              Discover products from independent stores and manage your shopping in one place.
            </p>
            <Link
              href="/contact"
              className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-emerald-800 transition hover:text-emerald-900"
            >
              <Mail aria-hidden="true" size={16} /> Contact C-Shop <ArrowUpRight aria-hidden="true" size={15} />
            </Link>
          </div>
          {linkGroups.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h2 className="text-sm font-semibold text-slate-900">{group.title}</h2>
              <ul className="mt-4 space-y-3">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-slate-600 transition hover:text-emerald-800">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 border-t border-slate-200 pt-5 text-sm text-slate-500">
          © {new Date().getFullYear()} C-Shop. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
