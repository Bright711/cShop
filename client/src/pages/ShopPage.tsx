
import { Suspense, useEffect, useState } from "react"
import ProductCard from "@/components/ProductCard"
import { MoveLeftIcon } from "lucide-react"
import { useRouter, useSearchParams } from "@/lib/navigation"
import { useAppDispatch, useAppSelector } from "@/lib/hooks"
import { fetchProducts } from "@/lib/features/product/productSlice"
import Loading from "@/components/Loading"
import { api } from "@/services/api"
import toast from "react-hot-toast"
import type { ApiCategory, Paginated } from "@/types/ecommerce"

 function ShopContent() {

    // get query params ?search=abc
    const searchParams = useSearchParams()
    const search = searchParams.get('search') || ""
    const category = searchParams.get('category') || ""
    const featured = searchParams.get('featured') === "true"
    const browseCategories = searchParams.get("browse") === "categories"
    const router = useRouter()
    const dispatch = useAppDispatch()
    const [categories, setCategories] = useState<ApiCategory[]>([])

    const products = useAppSelector(state => state.product.list)
    const status = useAppSelector(state => state.product.status)
    const error = useAppSelector(state => state.product.error)

    useEffect(() => {
        void dispatch(fetchProducts({ search: search || undefined, category: category || undefined, featured }))
    }, [dispatch, search, category, featured])

    useEffect(() => {
        void api.get<Paginated<ApiCategory> | ApiCategory[]>("/categories/")
            .then((response) => setCategories(Array.isArray(response) ? response : response.results))
            .catch((error: Error) => toast.error(error.message || "Unable to load categories."))
    }, [])

    return (
        <div className="min-h-[70vh] mx-6">
            <div className=" max-w-7xl mx-auto">
                {browseCategories && (
                    <section id="categories" aria-label="Product categories" className="pt-6">
                        <h2 className="text-lg font-semibold text-slate-800">Browse categories</h2>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" onClick={() => router.push("/shop")}
                                className="rounded-full border border-slate-300 px-4 py-2 text-sm hover:border-emerald-700">
                                All products
                            </button>
                            {categories.map((item) => (
                                <button key={item.id} type="button" onClick={() => router.push(`/shop?category=${encodeURIComponent(item.slug)}`)}
                                    className="rounded-full border border-slate-300 px-4 py-2 text-sm hover:border-emerald-700">
                                    {item.name}
                                </button>
                            ))}
                        </div>
                        {!categories.length && <p className="mt-3 text-sm text-slate-500">No categories are available yet.</p>}
                    </section>
                )}
                <h1 onClick={() => router.push('/shop')} className="text-2xl text-slate-500 my-6 flex items-center gap-2 cursor-pointer">
                    {(search || category || featured) && <MoveLeftIcon size={20} />}
                    {category || (featured ? "Featured" : "All")} <span className="text-slate-700 font-medium">Products</span>
                </h1>
                {status === "loading" && <Loading />}
                {status === "failed" && <p role="alert" className="my-12 text-center text-red-700">{error || "Could not load products."}</p>}
                {status === "succeeded" && products.length === 0 && <p className="my-12 text-center text-slate-500">No products match these filters.</p>}
                {status !== "loading" && status !== "failed" && (
                    <div className="grid grid-cols-2 sm:flex flex-wrap gap-6 xl:gap-12 mx-auto mb-32">
                        {products.map((product) => <ProductCard key={product.id} product={product} />)}
                    </div>
                )}
            </div>
        </div>
    )
}


export default function Shop() {
  return (
    <Suspense fallback={<div>Loading shop...</div>}>
      <ShopContent />
    </Suspense>
  );
}