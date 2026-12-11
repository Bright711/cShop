import { HomeIcon, LayoutListIcon, SettingsIcon, SquarePenIcon, SquarePlusIcon, StoreIcon, UserRound } from "lucide-react";
import { usePathname } from "@/lib/navigation";
import Avatar from "@/components/Avatar";
import Link from "@/components/Link";
import type { ApiStore } from "@/types/ecommerce";

type StoreIdentity = Pick<ApiStore, "logo" | "name" | "username">;

export default function StoreSidebar({ storeInfo }: { storeInfo: StoreIdentity | null }) {
  const pathname = usePathname();
  const storeUrl = storeInfo?.username ? `/shop/${storeInfo.username}` : "/store/settings";
  const sidebarLinks = [
    { name: "Overview", href: "/store", icon: HomeIcon },
    { name: "My Store", href: storeUrl, icon: StoreIcon },
    { name: "Products", href: "/store/manage-product", icon: SquarePenIcon },
    { name: "Add product", href: "/store/add-product", icon: SquarePlusIcon },
    { name: "Orders", href: "/store/orders", icon: LayoutListIcon },
    { name: "Store settings", href: "/store/settings", icon: SettingsIcon },
    { name: "Profile", href: "/profile", icon: UserRound },
  ];

  return (
    <aside className="shrink-0 border-b border-slate-200 bg-white sm:min-h-full sm:w-64 sm:border-b-0 sm:border-r">
      <div className="hidden items-center gap-3 border-b border-slate-100 px-5 py-6 sm:flex">
        <Avatar name={storeInfo?.name || "Your store"} className="size-11 text-sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{storeInfo?.name || "Your store"}</p>
          <p className="text-xs text-slate-500">Merchant workspace</p>
        </div>
      </div>
      <nav aria-label="Merchant navigation" className="flex gap-1 overflow-x-auto p-2 sm:flex-col sm:gap-1 sm:overflow-visible sm:p-3">
        {sidebarLinks.map(({ name, href, icon: Icon }) => {
          const active = name === "My Store"
            ? pathname === href
            : name === "Products"
              ? pathname === href || pathname.startsWith(`${href}/`)
              : pathname === href;
          return (
            <Link
              key={name}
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
