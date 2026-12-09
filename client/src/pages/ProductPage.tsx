
import ProductDescription from "@/components/ProductDescription";
import ProductDetails from "@/components/ProductDetails";
import { useParams } from "@/lib/navigation";
import { useEffect, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { Link } from "react-router-dom";
import { fetchProduct } from "@/lib/features/product/productSlice";
import Loading from "@/components/Loading";
import toast from "react-hot-toast";

export default function Product() {

    const { productId } = useParams();
    const products = useAppSelector(state => state.product.list);
    const dispatch = useAppDispatch();
    const [loading, setLoading] = useState(true);
    const product = products.find((item) => item.id === productId);

    useEffect(() => {
        if (!productId) return;
        setLoading(true);
        void dispatch(fetchProduct(productId))
            .unwrap()
            .catch((error: unknown) => {
                if (error instanceof Error && !error.message.includes("404")) {
                    toast.error("Could not load product details.");
                }
            })
            .finally(() => setLoading(false));
        scrollTo(0, 0)
    }, [dispatch, productId]);

    if (loading && !product) return <Loading />;

    if (!product) {
        return (
            <main className="mx-auto flex min-h-[55vh] max-w-xl flex-col items-center justify-center px-6 text-center">
                <h1 className="text-2xl font-semibold text-slate-900">Product not found</h1>
                <p className="mt-3 text-slate-600">This product may have been removed or the link may be incorrect.</p>
                <Link className="mt-6 rounded-lg bg-slate-900 px-5 py-3 font-medium text-white hover:bg-slate-700" to="/shop">
                    Browse products
                </Link>
            </main>
        )
    }

    return (
        <div className="mx-6">
            <div className="max-w-7xl mx-auto">

                {/* Breadcrums */}
                <div className="  text-gray-600 text-sm mt-8 mb-5">
                    Home / Products / {product?.category}
                </div>

                {/* Product Details */}
                {product && (<ProductDetails product={product} />)}

                {/* Description & Reviews */}
                {product && (<ProductDescription product={product} />)}
            </div>
        </div>
    );
}