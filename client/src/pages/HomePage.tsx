
import BestSelling from "@/components/BestSelling";
import Hero from "@/components/Hero";
import Newsletter from "@/components/Newsletter";
import OurSpecs from "@/components/OurSpec";
import LatestProducts from "@/components/LatestProducts";
import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks";
import { fetchProducts } from "@/lib/features/product/productSlice";

export default function Home() {
    const dispatch = useAppDispatch();
    useEffect(() => {
        void dispatch(fetchProducts({}));
    }, [dispatch]);
    return (
        <div>
            <Hero />
            <LatestProducts />
            <BestSelling />
            <OurSpecs />
            <Newsletter />
        </div>
    );
}
