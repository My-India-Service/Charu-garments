import http from "../api/http";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { currency } from "../App";

const STATUS_PILL = {
  "Order Placed": "bg-gray-100 text-gray-600",
  Packing: "bg-amber-50 text-amber-700",
  "Ready to Dispatch": "bg-orange-50 text-orange-700",
  Shipped: "bg-blue-50 text-blue-700",
  "Out for delivery": "bg-purple-50 text-purple-700",
  Delivered: "bg-green-50 text-green-700",
  Cancelled: "bg-red-50 text-red-600",
};

const rupee = (value) => `${currency}${Number(value || 0).toLocaleString("en-IN")}`;

const plural = (count, one, many) => `${count} ${Number(count) === 1 ? one : many}`;

const when = (value) => {
  const ms = Number(value || 0);
  if (!ms) return "—";
  return new Date(ms).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const Card = ({ label, value, hint }) => (
  <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
    <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{label}</p>
    <p className={`mt-2 text-xl font-semibold text-gray-900 ${value === "—" ? "animate-pulse text-gray-300" : ""}`}>{value}</p>
    {hint ? <p className="mt-1 text-xs text-gray-400">{hint}</p> : null}
  </div>
);

const Dashboard = ({ token }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        setLoading(true);
        const response = await http.get("/api/dashboard", {
          headers: { token },
        });
        if (ignore) return;
        if (!response.data.success) {
          toast.error(response.data.message || "Could not load dashboard");
          return;
        }
        setData(response.data.dashboard);
      } catch (error) {
        if (!ignore) toast.error(error.response?.data?.message || "Could not load dashboard");
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    load();
    return () => {
      ignore = true;
    };
  }, [token]);

  const sales = data?.sales;
  const maxRevenue = Math.max(1, ...(data?.days || []).map((day) => day.revenue));
  const maxStatus = Math.max(1, ...(data?.statuses || []).map((row) => row.count));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">
          Sales, orders, customers, open carts, and stock in one place.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card
          label="Today's sales"
          value={loading ? "—" : rupee(sales?.today.revenue)}
          hint={loading ? "" : plural(sales?.today.orders || 0, "order", "orders")}
        />
        <Card
          label="Last 7 days"
          value={loading ? "—" : rupee(sales?.week.revenue)}
          hint={loading ? "" : plural(sales?.week.orders || 0, "order", "orders")}
        />
        <Card
          label="Last 30 days"
          value={loading ? "—" : rupee(sales?.month.revenue)}
          hint={loading ? "" : plural(sales?.month.orders || 0, "order", "orders")}
        />
        <Card
          label="All sales"
          value={loading ? "—" : rupee(sales?.all.revenue)}
          hint={loading ? "" : `${plural(sales?.all.orders || 0, "order", "orders")}, cancelled excluded`}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label="Open orders" value={loading ? "—" : data?.openOrders ?? 0} hint="Not delivered or cancelled" />
        <Card label="Customers" value={loading ? "—" : data?.customers ?? 0} hint={loading ? "" : `${data?.loggedIn30d || 0} logged in, 30 days`} />
        <Card
          label="Open carts"
          value={loading ? "—" : data?.openCarts ?? 0}
          hint={
            loading
              ? ""
              : `${plural(data?.sittingPieces || 0, "piece", "pieces")} · ${plural(data?.guestCarts || 0, "guest", "guests")}`
          }
        />
        <Card
          label="Stock alerts"
          value={loading ? "—" : (data?.lowStock || 0) + (data?.outOfStock || 0)}
          hint={loading ? "" : `${data?.outOfStock || 0} out · ${data?.lowStock || 0} low · ${data?.pendingReturns || 0} returns`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md lg:col-span-3">
          <p className="text-sm font-semibold text-gray-800">Sales, last 7 days</p>
          <div className="mt-4 flex h-40 items-end gap-2">
            {(data?.days || Array.from({ length: 7 })).map((day, index) => (
              <div key={day?.key || index} className="flex h-full flex-1 flex-col justify-end">
                <div className="flex h-28 items-end">
                  <div
                    className="w-full rounded-t-md bg-slate-900"
                    style={{
                      height: day ? `${Math.max(day.revenue ? 8 : 2, (day.revenue / maxRevenue) * 100)}%` : "2%",
                    }}
                    title={day ? rupee(day.revenue) : ""}
                  />
                </div>
                <p className="mt-2 text-center text-[10px] text-gray-400">{day?.label || ""}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md lg:col-span-2">
          <p className="text-sm font-semibold text-gray-800">Orders by status</p>
          <ul className="mt-4 space-y-2.5">
            {(data?.statuses || []).map((row) => (
              <li key={row.status}>
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>{row.status}</span>
                  <span className="font-medium text-gray-800">{row.count}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-slate-900"
                    style={{ width: `${(row.count / maxStatus) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition duration-200 hover:shadow-md lg:col-span-3">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <p className="text-sm font-semibold text-gray-800">Recent orders</p>
            <Link to="/orders" className="btn btn-ghost px-2 py-1 text-xs text-gray-500 hover:text-gray-900">
              View all
            </Link>
          </div>
          {!loading && !(data?.recent || []).length ? (
            <p className="px-4 py-8 text-sm text-gray-500">No orders yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">When</th>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.recent || []).map((order) => (
                    <tr key={order.id} className="border-t border-gray-100 transition-colors hover:bg-gray-50">
                      <td className="px-4 py-3 whitespace-nowrap text-gray-500">{when(order.date)}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{order.name}</p>
                        <p className="text-xs text-gray-400">{order.method}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-1 text-[11px] font-medium ${STATUS_PILL[order.status] || "bg-gray-100 text-gray-600"}`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900">{rupee(order.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-800">Top products</p>
              <Link to="/list" className="btn btn-ghost px-2 py-1 text-xs text-gray-500 hover:text-gray-900">
                Products
              </Link>
            </div>
            <ul className="mt-3 space-y-3">
              {(data?.topProducts || []).length === 0 && !loading ? (
                <li className="text-sm text-gray-500">No sales yet.</li>
              ) : (
                (data?.topProducts || []).map((item) => (
                  <li key={item.name} className="-mx-2 flex items-start justify-between gap-3 rounded-lg px-2 py-1.5 text-sm transition hover:bg-gray-50">
                    <span className="text-gray-800">{item.name}</span>
                    <span className="shrink-0 text-right text-xs text-gray-500">
                      {item.quantity} sold
                      <br />
                      {rupee(item.revenue)}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </section>

          <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <p className="text-sm font-semibold text-gray-800">Payments</p>
            <ul className="mt-3 space-y-2">
              {(data?.payments || []).length === 0 && !loading ? (
                <li className="text-sm text-gray-500">No payments yet.</li>
              ) : (
                (data?.payments || []).map((row) => (
                  <li key={row.method} className="-mx-2 flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition hover:bg-gray-50">
                    <span className="text-gray-700">{row.method}</span>
                    <span className="text-gray-500">
                      {row.count} · {rupee(row.revenue)}
                    </span>
                  </li>
                ))
              )}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <Link to="/orders" className="btn btn-secondary btn-sm btn-pill">
                Orders
              </Link>
              <Link to="/leads" className="btn btn-secondary btn-sm btn-pill">
                Open carts
              </Link>
              <Link to="/inventory" className="btn btn-secondary btn-sm btn-pill">
                Inventory
              </Link>
              <Link to="/returns" className="btn btn-secondary btn-sm btn-pill">
                Returns
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
