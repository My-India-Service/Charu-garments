import http from "../api/http";
import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { PageLoader, Spinner } from "../components/Loader";

const carrierLabel = (carrier) =>
  carrier === "nimbuspost"
    ? "NimbusPost"
    : carrier === "ithink"
      ? "iThink Logistics"
      : carrier === "charu_fleet"
        ? "Charu Store Logistics"
        : "Shiprocket";

const modeLabel = (shipment) => {
  if (shipment?.shippingMode === "own") {
    return `Own courier${shipment.courierName ? ` · ${shipment.courierName}` : ""}`;
  }
  return `Charu Store · ${carrierLabel(shipment?.carrier)}`;
};

const Tracking = ({ token }) => {
  const [rows, setRows] = useState([]);
  const [store, setStore] = useState("all");
  const [status, setStatus] = useState("all");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const response = await http.get("/api/order/tracking", {
        headers: { token },
      });
      if (response.data.success) setRows(response.data.rows || []);
      else toast.error(response.data.message);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [token]);

  const stores = useMemo(
    () => ["all", ...new Set(rows.map((row) => row.shipment?.sellerName).filter(Boolean))],
    [rows],
  );

  const visible = rows.filter((row) => {
    const shipment = row.shipment || {};
    if (store !== "all" && shipment.sellerName !== store) return false;
    if (status !== "all" && shipment.status !== status) return false;
    return true;
  });

  const book = async (row) => {
    const key = `${row.orderId}-${row.shipment?.sellerId || "charu"}`;
    setBusy(key);
    try {
      const response = await http.post(
        "/api/order/book",
        { orderId: row.orderId, sellerId: row.shipment?.sellerId || "" },
        { headers: { token } },
      );
      if (response.data.success) {
        toast.success(response.data.message);
        await load();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-medium text-gray-800">Store tracking</h1>
        <p className="text-sm text-gray-500 mt-1">
          Packing and dispatch for every store. Charu Store can book Shiprocket or NimbusPost when a store uses centralized shipping.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <select
          value={store}
          onChange={(event) => setStore(event.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm transition hover:border-gray-300 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/5"
        >
          {stores.map((name) => (
            <option key={name} value={name}>
              {name === "all" ? "All stores" : name}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm transition hover:border-gray-300 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/5"
        >
          {["all", "Order Placed", "Packing", "Ready to Dispatch", "Shipped", "Out for delivery", "Delivered", "Cancelled"].map(
            (item) => (
              <option key={item} value={item}>
                {item === "all" ? "All statuses" : item}
              </option>
            ),
          )}
        </select>
      </div>
      {loading ? (
        <PageLoader label="Loading shipments" />
      ) : (
      <div className="grid gap-3">
        {visible.map((row) => {
          const shipment = row.shipment || {};
          const key = `${row.orderId}-${shipment.sellerId || "charu"}`;
          const tracking = shipment.awb || shipment.trackingId;
          return (
            <article key={key} className="rounded-xl border border-gray-200 bg-white p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-gray-900">{shipment.sellerName || "Store"}</p>
                  <p className="text-sm text-gray-500">
                    {row.customer || "Customer"} · {row.phone} · {row.city}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">Order {String(row.orderId).slice(-8).toUpperCase()}</p>
                </div>
                <p className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800">{shipment.status}</p>
              </div>
              <p className="mt-3 text-sm text-gray-600">{modeLabel(shipment)}</p>
              {tracking && (
                <p className="mt-1 text-sm text-gray-600">
                  Tracking {tracking}
                  {shipment.trackingUrl && (
                    <>
                      {" "}
                      ·{" "}
                      <a className="underline" href={shipment.trackingUrl} target="_blank" rel="noreferrer">
                        Open
                      </a>
                    </>
                  )}
                </p>
              )}
              {shipment.carrierError && (
                <p className="mt-2 text-sm text-amber-700">{shipment.carrierError}</p>
              )}
              {shipment.shippingMode === "charustore" &&
                shipment.dispatchMode !== "fleet" &&
                shipment.carrier !== "charu_fleet" &&
                !shipment.awb &&
                ["Order Placed", "Packing", "Ready to Dispatch"].includes(shipment.status) && (
                <button
                  type="button"
                  disabled={busy === key}
                  onClick={() => book(row)}
                  className="btn btn-primary btn-sm mt-3"
                >
                  {busy === key && <Spinner className="h-3.5 w-3.5 border-white/30 border-t-white" />}
                  {busy === key ? "Booking..." : "Book with Charu Store courier"}
                </button>
              )}
            </article>
          );
        })}
        {!visible.length && <p className="text-sm text-gray-500">No store shipments match these filters.</p>}
      </div>
      )}
    </div>
  );
};

export default Tracking;
