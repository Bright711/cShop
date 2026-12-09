import { useEffect, useState } from "react";
import Link from "@/components/Link";
import { getAllPages } from "@/services/api";
import type { ApiCategory } from "@/types/ecommerce";

const CategoriesMarquee = () => {
    const [categories, setCategories] = useState<ApiCategory[]>([]);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        void getAllPages<ApiCategory>("/categories/")
            .then((items) => {
                if (active) setCategories(items);
            })
            .catch((cause: Error) => {
                if (active) setError(cause.message || "Unable to load categories.");
            });
        return () => { active = false; };
    }, []);

    return error ? (
        <p role="alert" className="mx-auto my-6 max-w-7xl text-sm text-red-700">{error}</p>
    ) : categories.length === 0 ? null : (
        <div className="overflow-hidden w-full relative max-w-7xl mx-auto select-none group sm:my-20">
            <div className="absolute left-0 top-0 h-full w-20 z-10 pointer-events-none bg-gradient-to-r from-white to-transparent" />
            <div className="flex min-w-[200%] animate-[marqueeScroll_10s_linear_infinite] sm:animate-[marqueeScroll_40s_linear_infinite] group-hover:[animation-play-state:paused] gap-4" >
                {[...categories, ...categories, ...categories, ...categories].map((category, index) => (
                    <Link key={`${category.id}-${index}`} href={`/shop?category=${encodeURIComponent(category.slug)}`} className="px-5 py-2 bg-slate-100 rounded-lg text-slate-500 text-xs sm:text-sm hover:bg-slate-600 hover:text-white active:scale-95 transition-all duration-300">
                        {category.name}
                    </Link>
                ))}
            </div>
            <div className="absolute right-0 top-0 h-full w-20 md:w-40 z-10 pointer-events-none bg-gradient-to-l from-white to-transparent" />
        </div>
    );
};

export default CategoriesMarquee;