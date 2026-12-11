
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

export default function OrdersAreaChart({ allOrders }: { allOrders: { createdAt: string }[] }) {

    // Group orders by date
    const ordersPerDay = allOrders.reduce<Record<string, number>>((acc, order) => {
        const date = new Date(order.createdAt).toISOString().split('T')[0] // format: YYYY-MM-DD
        acc[date] = (acc[date] || 0) + 1
        return acc
    }, {})

    // Convert to array for Recharts
    const chartData = Object.entries(ordersPerDay).map(([date, count]) => ({
        date,
        orders: count
    }))

    if (chartData.length === 0) {
        return <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">No order activity to chart yet.</p>
    }

    return (
        <div className="h-[280px] w-full text-xs sm:h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <defs>
                        <linearGradient id="ordersFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#15966b" stopOpacity={0.24} />
                            <stop offset="95%" stopColor="#15966b" stopOpacity={0.02} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#e5e7eb" strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: "#6b7280" }} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#6b7280" }} />
                    <Tooltip contentStyle={{ borderRadius: 12, borderColor: "#e5e7eb" }} />
                    <Area type="monotone" dataKey="orders" name="Orders" stroke="#107653" fill="url(#ordersFill)" strokeWidth={2.5} />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    )
}
