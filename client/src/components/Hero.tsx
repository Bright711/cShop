import { ArrowRight, BadgeCheck, Layers3, ShoppingBag } from "lucide-react";
import CategoriesMarquee from "./CategoriesMarquee";
import Link from "@/components/Link";

export default function Hero() {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="my-8 grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="relative overflow-hidden rounded-3xl bg-emerald-50 px-6 py-10 sm:px-10 sm:py-14 lg:min-h-[380px] lg:px-14">
          <div aria-hidden="true" className="absolute -right-20 -top-24 size-80 rounded-full border-[36px] border-white/60" />
          <div aria-hidden="true" className="absolute -bottom-28 right-24 size-56 rounded-full bg-emerald-100/70" />
          <div className="relative max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-emerald-800 shadow-sm">
              <BadgeCheck aria-hidden="true" size={17} /> Shop independent
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-5xl">
              Good finds from stores you can trust.
            </h1>
            <p className="mt-4 max-w-lg text-base leading-7 text-slate-600">
              Explore products from independent C-Shop merchants and find your next everyday favourite.
            </p>
            <Link
              href="/shop"
              className="mt-8 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-emerald-800"
            >
              Explore products <ArrowRight aria-hidden="true" size={18} />
            </Link>
          </div>
          <ShoppingBag aria-hidden="true" className="absolute bottom-8 right-8 hidden size-24 text-emerald-700/15 sm:block lg:bottom-12 lg:right-12 lg:size-32" />
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <Link
            href="/shop?featured=true"
            className="group flex min-h-40 items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 transition hover:border-emerald-200 hover:shadow-md"
          >
            <div>
              <p className="text-sm font-medium text-emerald-700">Handpicked for you</p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">Featured products</h2>
              <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-slate-600 group-hover:text-emerald-800">
                See what’s popular <ArrowRight aria-hidden="true" size={16} className="transition group-hover:translate-x-1" />
              </span>
            </div>
            <BadgeCheck aria-hidden="true" className="size-12 shrink-0 text-emerald-100 group-hover:text-emerald-200" />
          </Link>
          <Link
            href="/shop?browse=categories"
            className="group flex min-h-40 items-center justify-between gap-4 rounded-3xl bg-slate-900 p-6 text-white transition hover:bg-slate-800"
          >
            <div>
              <p className="text-sm font-medium text-emerald-300">Find your next favourite</p>
              <h2 className="mt-2 text-2xl font-semibold">Browse categories</h2>
              <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-slate-300 group-hover:text-white">
                Explore the marketplace <ArrowRight aria-hidden="true" size={16} className="transition group-hover:translate-x-1" />
              </span>
            </div>
            <Layers3 aria-hidden="true" className="size-12 shrink-0 text-white/20 group-hover:text-white/40" />
          </Link>
        </div>
      </div>
      <CategoriesMarquee />
    </section>
  );
}
