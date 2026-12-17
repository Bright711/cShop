import { ClipboardListIcon, HomeIcon, MailIcon, PackageIcon, ShieldCheckIcon, StoreIcon, TicketPercentIcon } from "lucide-react";
import { usePathname } from "@/lib/navigation";
import Avatar from "@/components/Avatar";
import Link from "@/components/Link";
import { useAppSelector } from "@/lib/hooks";

const sidebarLinks = [
  { name: "Overview", href: "/admin", icon: HomeIcon },
  { name: "Stores", href: "/admin/stores", icon: StoreIcon },
  { name: "Store approvals", href: "/admin/approve", icon: ShieldCheckIcon },
  { name: "Orders", href: "/admin/orders", icon: ClipboardListIcon },
  { name: "Products", href: "/admin/products", icon: PackageIcon },
  { name: "Contact messages", href: "/admin/contact-messages", icon: MailIcon },
  { name: "Coupons", href: "/admin/coupons", icon: TicketPercentIcon },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const user = useAppSelector((state) => state.auth.user);

  return (
    <aside className="shrink-0 border-b border-slate-200 bg-white sm:min-h-full sm:w-64 sm:border-b-0 sm:border-r">
      <div className="hidden items-center gap-3 border-b border-slate-100 px-5 py-6 sm:flex">
        <Avatar name={user?.name || "Administrator"} className="size-11 text-sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{user?.name || "Administrator"}</p>
          <p className="text-xs text-slate-500">Administrator</p>
        </div>
      </div>
      <nav aria-label="Administrator navigation" className="flex gap-1 overflow-x-auto p-2 sm:flex-col sm:gap-1 sm:overflow-visible sm:p-3">
        {sidebarLinks.map(({ name, href, icon: Icon }) => {
          const active = pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition sm:w-full ${
                active
                  ? "bg-emerald-50 text-emerald-800"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Icon aria-hidden="true" size={18} />
              <span>{name}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
