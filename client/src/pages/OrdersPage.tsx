import PageTitle from "@/components/PageTitle";
import { useEffect, useState } from "react";
import OrderItem from "@/components/OrderItem";
import { api } from "@/services/api";
import type { ApiOrder, Paginated } from "@/types/ecommerce";
import Loading from "@/components/Loading";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useAppSelector } from "@/lib/hooks";

export default function Orders() {
    const user = useAppSelector((state) => state.auth.user);
    const [orders, setOrders] = useState<ApiOrder[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        if (!user) {
            setLoading(false);
            return;
        }
        let active = true;
        setLoading(true);
        void api.get<Paginated<ApiOrder> | ApiOrder[]>("/orders/")
            .then((response) => {
                if (!active) return;
                setOrders(Array.isArray(response) ? response : response.results);
                setError(null);
            })
            .catch((cause: unknown) => {
                if (!active) return;
                const message = cause instanceof Error ? cause.message : "Could not load orders.";
                setError(message);
                toast.error(message);
            })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [user, refreshKey]);

    if (!user) {
        return (
            <main className="min-h-[65vh] flex flex-col items-center justify-center gap-4 text-center">
                <h1 className="text-2xl font-semibold">Sign in to view your orders</h1>
                <Link to="/login" className="rounded-lg bg-slate-900 px-5 py-3 text-white">Sign in</Link>
            </main>
        );
    }

    if (loading) return <Loading />;

    return (
        <div className="min-h-[70vh] mx-6">
            <div className="my-12 max-w-7xl mx-auto">
                <PageTitle heading="My Orders" text={`Showing ${orders.length} orders`} linkText="Go to home" />
                {error && <p role="alert" className="my-8 text-red-700">{error}</p>}
                {!error && orders.length === 0 ? (
                    <div className="min-h-[40vh] flex flex-col items-center justify-center gap-5 text-slate-500">
                        <p className="text-2xl font-semibold">You have no orders yet</p>
                        <Link to="/shop" className="rounded-lg bg-slate-900 px-5 py-3 text-white">Browse products</Link>
                    </div>
                ) : orders.length > 0 && (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[720px] max-w-5xl text-slate-600 border-separate border-spacing-y-8 border-spacing-x-4">
                            <thead>
                                <tr className="text-slate-700">
                                    <th className="text-left">Product</th>
                                    <th className="text-center">Total</th>
                                    <th className="text-left">Delivery address</th>
                                    <th className="text-left">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {orders.map((order) => (
                                    <OrderItem
                                        order={order}
                                        key={order.id}
                                        onPaid={() => setRefreshKey((current) => current + 1)}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
