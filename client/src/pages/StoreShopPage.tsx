import ProductCard from "@/components/ProductCard";
import Avatar from "@/components/Avatar";
import { useParams } from "@/lib/navigation";
import { useEffect, useState } from "react";
import { MailIcon, MapPinIcon } from "lucide-react";
import Loading from "@/components/Loading";
import Image from "@/components/Image";
import { Link } from "react-router-dom";
import { api } from "@/services/api";
import type { ApiProduct, ApiStore, Paginated } from "@/types/ecommerce";
import { normalizeProduct } from "@/types/ecommerce";
import toast from "react-hot-toast";

export default function StoreShop() {
    const { username } = useParams();
    const [products, setProducts] = useState<ApiProduct[]>([]);
    const [storeInfo, setStoreInfo] = useState<ApiStore | null>(null);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);

    useEffect(() => {
        if (!username) return;
        let active = true;
        setLoading(true);
        setNotFound(false);
        void Promise.all([
            api.get<ApiStore>(`/stores/${encodeURIComponent(username)}/`),
            api.get<Paginated<ApiProduct> | ApiProduct[]>(`/products/?store=${encodeURIComponent(username)}`),
        ]).then(([store, response]) => {
            if (!active) return;
            setStoreInfo(store);
            setProducts((Array.isArray(response) ? response : response.results).map(normalizeProduct));
        }).catch((error: unknown) => {
            if (!active) return;
            setNotFound(true);
            if (!(error && typeof error === "object" && "status" in error && error.status === 404)) {
                toast.error("Could not load this store.");
            }
        }).finally(() => {
            if (active) setLoading(false);
        });
        return () => { active = false; };
    }, [username]);

    if (loading) return <Loading />;
    if (notFound || !storeInfo) {
        return (
            <main className="mx-auto flex min-h-[55vh] max-w-xl flex-col items-center justify-center px-6 text-center">
                <h1 className="text-2xl font-semibold text-slate-900">Store not found</h1>
                <p className="mt-3 text-slate-600">We couldn’t find an active store with that username.</p>
                <Link className="mt-6 rounded-lg bg-slate-900 px-5 py-3 font-medium text-white hover:bg-slate-700" to="/shop">
                    Browse products
                </Link>
            </main>
        );
    }

    return (
        <div className="min-h-[70vh] mx-6">
            <div className="mx-auto mt-6 flex max-w-7xl flex-col items-center gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:flex-row md:p-10">
                {storeInfo.logo ? (
                    <Image src={storeInfo.logo} alt={`${storeInfo.name} logo`}
                        className="size-32 rounded-2xl border border-slate-100 object-cover sm:size-36" width={200} height={200} />
                ) : (
                    <Avatar name={storeInfo.name} className="size-32 rounded-2xl text-4xl sm:size-36" />
                )}
                <div className="text-center md:text-left">
                    <h1 className="text-3xl font-semibold text-slate-800">{storeInfo.name}</h1>
                    <p className="text-sm text-slate-600 mt-2 max-w-lg">{storeInfo.description}</p>
                    <div className="space-y-2 text-sm text-slate-500 mt-4">
                        {storeInfo.address && <div className="flex items-center"><MapPinIcon className="w-4 h-4 mr-2" /><span>{storeInfo.address}</span></div>}
                        <div className="flex items-center"><MailIcon className="w-4 h-4 mr-2" /><span>{storeInfo.email}</span></div>
                    </div>
                </div>
            </div>
            <div className="max-w-7xl mx-auto mb-40">
                <h2 className="text-2xl mt-12">Shop <span className="text-slate-800 font-medium">Products</span></h2>
                {products.length === 0 ? <p className="mt-6 text-slate-500">This store has no active products yet.</p> : (
                    <div className="mt-5 grid grid-cols-2 sm:flex flex-wrap gap-6 xl:gap-12 mx-auto">
                        {products.map((product) => <ProductCard key={product.id} product={product} />)}
                    </div>
                )}
            </div>
        </div>
    );
}
