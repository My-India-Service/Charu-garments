import React, { useContext, useEffect, useState } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { ShopContext } from "../context/ShopContext";
import { OrderTrackingTimeline } from "./OrderTrackingTimeline";
import axios from "axios";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Copy,
  RefreshCw,
  Check,
  CheckCircle2,
  ClipboardList,
  Package,
  Truck,
  Route as RouteIcon,
  PackageCheck,
  MapPin,
  CreditCard,
  Receipt,
  AlertTriangle,
} from "lucide-react";

const statusStyles = {
  "Order Placed": "bg-gray-100 text-gray-600",
  Packing: "bg-amber-50 text-amber-700",
  "Ready to Dispatch": "bg-orange-50 text-orange-700",
  Shipped: "bg-blue-50 text-blue-700",
  "Out for delivery": "bg-purple-50 text-purple-700",
  Delivered: "bg-green-50 text-green-700",
  Cancelled: "bg-red-50 text-red-700",
};

const getStatusStyle = (status) =>
  statusStyles[status] || "bg-gray-100 text-gray-600";

const STEPS = [
  {
    key: "Order Placed",
    label: "Order Placed",
    icon: <ClipboardList className="w-4 h-4" />,
  },
  { key: "Packing", label: "Packing", icon: <Package className="w-4 h-4" /> },
  { key: "Ready to Dispatch", label: "Ready to Dispatch", icon: <Package className="w-4 h-4" /> },
  { key: "Shipped", label: "Shipped", icon: <Truck className="w-4 h-4" /> },
  {
    key: "Out for delivery",
    label: "Out for Delivery",
    icon: <RouteIcon className="w-4 h-4" />,
  },
  {
    key: "Delivered",
    label: "Delivered",
    icon: <PackageCheck className="w-4 h-4" />,
  },
];

// ─── helpers ──────────────────────────────────────────────────────────────────

function fmtDate(date) {
  if (!date) return null;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(date));
}

// ─── Cancelled Timeline ───────────────────────────────────────────────────────

const CANCEL_STEPS = [
  { key: "Order Placed", label: "Order placed" },
  { key: "Packing", label: "Packing" },
  { key: "Ready to Dispatch", label: "Ready to dispatch" },
  { key: "Shipped", label: "Shipped" },
  { key: "Out for delivery", label: "Out for delivery" },
];

function CancelledTimeline({ order, isRefunded }) {
  const lastActiveIndex = (() => {
    for (let i = CANCEL_STEPS.length - 1; i >= 0; i--) {
      if (order.statusHistory?.find((h) => h.status === CANCEL_STEPS[i].key)) {
        return i;
      }
    }
    return -1;
  })();

  const showRefund = order.payment && order.paymentMethod !== "COD";

  const rows = [
    ...CANCEL_STEPS.slice(0, lastActiveIndex + 1).map((s) => {
      const entry = order.statusHistory?.find((h) => h.status === s.key);
      return { type: "done", label: s.label, date: entry?.date };
    }),
    { type: "cancelled", label: "Order cancelled", date: order.cancelledAt },
    ...(showRefund
      ? [
          {
            type: isRefunded ? "refunded" : "pending-refund",
            label: isRefunded ? "Refund processed" : "Refund initiated",
            date: isRefunded ? order.refundDate : order.cancelledAt,
            sub: isRefunded
              ? null
              : "Amount will be credited within 5–7 business days",
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-0">
      {rows.map((row, i) => {
        const isLast = i === rows.length - 1;
        const isCancelledRow = row.type === "cancelled";
        const isRefundedRow = row.type === "refunded";
        const isPendingRefund = row.type === "pending-refund";
        const isDone = row.type === "done";

        return (
          <div key={i} className="relative flex gap-4">
            {/* ── Spine ── */}
            <div className="flex flex-col items-center">
              {/* Node */}
              <div
                className={`relative z-10 flex-shrink-0 flex items-center justify-center rounded-full transition-all ${
                  isCancelledRow
                    ? "w-7 h-7 bg-red-50 border-2 border-red-400"
                    : isRefundedRow
                      ? "w-7 h-7 bg-green-600 border-2 border-green-600"
                      : isPendingRefund
                        ? "w-7 h-7 bg-white border-2 border-slate-300"
                        : "w-7 h-7 bg-slate-900 border-2 border-slate-900"
                }`}
              >
                {isDone && (
                  <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />
                )}
                {isCancelledRow && (
                  <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
                )}
                {isRefundedRow && (
                  <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />
                )}
                {isPendingRefund && (
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                )}
              </div>
              {/* Connector */}
              {!isLast && (
                <div
                  className={`w-px flex-1 mt-1 mb-1 min-h-[28px] ${
                    isDone && !isCancelledRow ? "bg-slate-300" : "bg-slate-200"
                  }`}
                />
              )}
            </div>

            {/* ── Content ── */}
            <div
              className={`flex-1 min-w-0 ${isLast ? "pb-0" : "pb-5"} pt-0.5`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p
                    className={`text-[13px] sm:text-sm font-semibold leading-snug ${
                      isCancelledRow
                        ? "text-red-600"
                        : isRefundedRow
                          ? "text-green-700"
                          : isPendingRefund
                            ? "text-slate-600"
                            : "text-slate-900"
                    }`}
                  >
                    {row.label}
                  </p>
                  {row.sub && (
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                      {row.sub}
                    </p>
                  )}
                </div>
                {row.date && (
                  <p className="text-[10px] sm:text-[11px] text-slate-400 whitespace-nowrap flex-shrink-0 mt-0.5">
                    {fmtDate(row.date)}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const OrderDetails = () => {
  const { orderId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { backendUrl, token, currency, products } = useContext(ShopContext);

  const [order, setOrder] = useState(location.state?.order || null);
  const [loading, setLoading] = useState(!location.state?.order);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestType, setRequestType] = useState("return");
  const [requestReason, setRequestReason] = useState("Wrong size");
  const [requestNote, setRequestNote] = useState("");
  const [requestLoading, setRequestLoading] = useState(false);
  const [exchangeSizes, setExchangeSizes] = useState({});

  const fetchOrder = async (silent = false) => {
    try {
      if (!token) {
        setLoading(false);
        return;
      }
      if (silent) setRefreshing(true);

      const response = await axios.post(
        backendUrl + "/api/order/userorders",
        {},
        { headers: { token } },
      );

      if (response.data.success) {
        const found = response.data.orders.find((o) => o._id === orderId);
        if (found) {
          setOrder(found);
        } else if (!silent) {
          toast.error("Order not found");
          navigate("/orders");
        }
      }
    } catch (error) {
      console.log(error);
      toast.error(error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!order) fetchOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, orderId]);

  const cancelOrder = async () => {
    try {
      setCancelLoading(true);
      const response = await axios.post(
        backendUrl + "/api/order/cancel",
        { orderId },
        { headers: { token } },
      );
      if (response.data.success) {
        toast.success(response.data.message);
        setCancelOpen(false);
        fetchOrder(true);
      } else {
        toast.error(response.data.message);
        setCancelOpen(false);
      }
    } catch (error) {
      console.log(error);
      toast.error(error.message);
    } finally {
      setCancelLoading(false);
    }
  };

  const submitRequest = async () => {
    try {
      setRequestLoading(true);
      const response = await axios.post(
        backendUrl + "/api/return/request",
        {
          orderId,
          type: requestType,
          reason: requestReason,
          note: requestNote,
          exchangeItems:
            requestType === "exchange"
              ? Object.entries(exchangeSizes)
                  .filter(([, newSize]) => newSize)
                  .map(([itemIndex, newSize]) => ({
                    itemIndex: Number(itemIndex),
                    newSize,
                  }))
              : [],
        },
        { headers: { token } },
      );
      if (response.data.success) {
        toast.success(
          requestType === "exchange"
            ? "Exchange requested. We'll send the new size after approval."
            : "Request submitted. Refund will be added to your wallet after approval.",
        );
        setRequestOpen(false);
        setRequestNote("");
        fetchOrder(true);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setRequestLoading(false);
    }
  };

  const copyOrderId = () => {
    if (!order?._id) return;
    navigator.clipboard
      .writeText(order._id)
      .then(() => toast.success("Order ID copied"))
      .catch(() => toast.error("Couldn't copy Order ID"));
  };

  // ── Loading skeleton ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="border-t border-gray-200 pt-8 sm:pt-14 px-4 sm:px-6 lg:px-0 pb-20 max-w-5xl mx-auto overflow-x-hidden">
        <div className="h-6 w-44 bg-gray-100 rounded mb-6 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5 min-w-0">
            <div className="h-64 bg-gray-100 rounded-2xl animate-pulse" />
            <div className="h-48 bg-gray-100 rounded-2xl animate-pulse" />
          </div>
          <div className="space-y-5 min-w-0">
            <div className="h-40 bg-gray-100 rounded-2xl animate-pulse" />
            <div className="h-40 bg-gray-100 rounded-2xl animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="border-t border-gray-200 pt-14 px-4 pb-20 max-w-5xl mx-auto text-center overflow-x-hidden">
        <p className="text-sm text-gray-400">Order not found.</p>
        <button
          onClick={() => navigate("/orders")}
          className="mt-4 text-sm font-semibold text-gray-900 underline"
        >
          Back to Orders
        </button>
      </div>
    );
  }

  const currentIndex = STEPS.findIndex((s) => s.key === order.status);
  const isCancelled = order.status === "Cancelled";
  const canCancel =
    order.status === "Order Placed" || order.status === "Packing";
  const isRefunded = order.refundStatus === "Refunded";
  const deliveredAt = order.statusHistory?.find(
    (row) => row.status === "Delivered",
  )?.date;
  const withinReturnWindow =
    deliveredAt && Date.now() - deliveredAt <= 7 * 24 * 60 * 60 * 1000;
  const activeRequest =
    order.returnRequest && order.returnRequest.status !== "Rejected"
      ? order.returnRequest
      : null;
  const canAskReturn =
    order.status === "Delivered" &&
    withinReturnWindow &&
    !isRefunded &&
    !activeRequest;
  const canAskExchange = canAskReturn;
  const canAskRefund =
    !isRefunded &&
    !activeRequest &&
    ((order.status === "Cancelled" && (order.payment || order.walletUsed > 0)) ||
      (order.status === "Delivered" && withinReturnWindow));
  const totalItems = order.items.reduce(
    (sum, it) => sum + Number(it.quantity || 0),
    0,
  );
  const lineAmount = (it) =>
    it.lineTotal != null
      ? Number(it.lineTotal)
      : Number(it.price || 0) * Number(it.quantity || 0);
  const subtotal = order.items.reduce((sum, it) => sum + lineAmount(it), 0);
  const deliveryFee =
    order.deliveryCharge != null
      ? Number(order.deliveryCharge)
      : Math.max(
          order.amount + Number(order.couponDiscount || 0) - subtotal,
          0,
        );
  const fastExtra = Number(order.fastCharge || 0);
  const standardDelivery = Math.max(deliveryFee - fastExtra, 0);
  const a = order.address || {};

  const getStepDate = (step, i) => {
    if (i === 0) return order.date;
    const entry = order.statusHistory?.find((h) => h.status === step.key);
    return entry?.date;
  };

  return (
    // overflow-x-hidden on the root prevents any child from widening the page
    <div className="border-t border-gray-200 pt-8 sm:pt-14 px-4 sm:px-6 lg:px-0 pb-28 lg:pb-16 max-w-5xl mx-auto overflow-x-hidden">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        {/* Left: back button + title + order ID */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={() => navigate("/orders")}
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={2.5} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg sm:text-xl font-semibold text-gray-900">
              Order Details
            </h1>
            <button
              onClick={copyOrderId}
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-700 font-mono mt-0.5 transition-colors w-full min-w-0"
            >
              {/* truncate keeps the long hex ID inside its container */}
              <span className="truncate">ID: {order._id}</span>
              <Copy className="w-3.5 h-3.5 flex-shrink-0" />
            </button>
          </div>
        </div>

        {/* Right: status badge — flex-shrink-0 stops it from being squeezed */}
        <span
          className={`self-start sm:self-auto flex-shrink-0 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3 py-1.5 rounded-full whitespace-nowrap ${getStatusStyle(order.status)}`}
        >
          <span className="relative flex h-2 w-2 flex-shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-50" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-current" />
          </span>
          {order.status}
        </span>
      </div>

      {/* ── Grid ───────────────────────────────────────────────────────────── */}
      {/* grid-cols-1 is explicit for mobile; lg bumps to 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── Left column ─────────────────────────────────────────────────── */}
        {/* min-w-0 prevents the column from overflowing grid bounds */}
        <div className="lg:col-span-2 space-y-5 min-w-0 w-full">
          {/* Items card */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 min-w-0">
            <div className="flex items-center gap-2 mb-4">
              <Package className="w-4 h-4 flex-shrink-0" />
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">
                Items ({totalItems})
              </h2>
            </div>

            <div className="divide-y divide-gray-100">
              {order.items.map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => navigate(`/product/${item._id}`)}
                  className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0 cursor-pointer hover:bg-gray-50 -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0 rounded-xl overflow-hidden border border-gray-100 bg-gray-50">
                    <img
                      className="w-full h-full object-cover object-top"
                      src={item.image[0]}
                      alt={item.name}
                    />
                  </div>
                  {/* min-w-0 ensures long names wrap instead of overflowing */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 leading-snug">
                      {item.name}
                    </p>
                    <p className="text-xs text-gray-400">
                      Sold by {item.sellerName || "Charu Garments"}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      {item.color && (
                        <span className="text-xs px-2 py-0.5 border border-gray-200 bg-gray-50 text-gray-600 rounded-sm uppercase tracking-wider font-medium">
                          {item.color}
                        </span>
                      )}
                      <span className="text-xs px-2 py-0.5 border border-gray-200 bg-gray-50 text-gray-600 rounded-sm uppercase tracking-wider font-medium">
                        Size: {item.size}
                      </span>
                      <span className="text-xs px-2 py-0.5 border border-gray-200 bg-gray-50 text-gray-600 rounded-sm uppercase tracking-wider font-medium">
                        Qty: {item.quantity}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-gray-900 flex-shrink-0">
                    {currency}
                    {lineAmount(item)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {order.shipments?.length > 0 && (
            <div className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 min-w-0">
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-4">
                Store shipments
              </h2>
              <div className="space-y-3">
                {order.shipments.map((shipment) => (
                  <div key={shipment.sellerId || "charu"} className="rounded-xl bg-gray-50 px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-gray-900">{shipment.sellerName}</p>
                      <p className="text-xs text-gray-500">{shipment.status}</p>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">
                      {shipment.shippingMode === "own"
                        ? `Own courier${shipment.courierName ? ` · ${shipment.courierName}` : ""}`
                        : shipment.carrier === "charu_fleet" || shipment.dispatchMode === "fleet"
                          ? `Charu Store Delivery${
                              shipment.riderName
                                ? ` · Rider: ${shipment.riderName}${
                                    shipment.riderPhone ? ` · ${shipment.riderPhone}` : ""
                                  }`
                                : ""
                            }`
                          : shipment.carrier === "nimbuspost"
                            ? "Charu Store · NimbusPost"
                            : shipment.carrier === "ithink"
                              ? "Charu Store · iThink Logistics"
                              : "Charu Store · Shiprocket"}
                    </p>
                    {(shipment.awb || shipment.trackingId) && (
                      <p className="mt-1 text-xs text-gray-600">
                        Tracking {shipment.awb || shipment.trackingId}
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
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tracking card */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 min-w-0">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">
                Tracking
              </h2>
              <button
                onClick={() => fetchOrder(true)}
                disabled={refreshing}
                className="flex-shrink-0 flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900 disabled:opacity-50 transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {isCancelled ? (
              <CancelledTimeline order={order} isRefunded={isRefunded} />
            ) : (
              <OrderTrackingTimeline
                order={order}
                currentIndex={currentIndex}
              />
            )}
          </div>
        </div>

        {/* ── Right column ────────────────────────────────────────────────── */}
        <div className="space-y-5 min-w-0 w-full">
          {/* Order summary */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 min-w-0">
            <div className="flex items-center gap-2 mb-3">
              <Receipt className="w-4 h-4 flex-shrink-0" />
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">
                Order Summary
              </h2>
            </div>
            <div className="text-sm text-gray-600 space-y-2.5">
              <div className="flex items-center justify-between">
                <span>Subtotal</span>
                <span className="text-gray-900">
                  {currency}
                  {subtotal}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Delivery Fee</span>
                <span className="text-gray-900">
                  {standardDelivery === 0 ? "Free" : `${currency}${standardDelivery}`}
                </span>
              </div>
              {fastExtra > 0 && (
                <div className="flex items-center justify-between">
                  <span>Fast delivery</span>
                  <span className="text-gray-900">
                    {currency}
                    {fastExtra}
                  </span>
                </div>
              )}
              {order.couponDiscount > 0 && (
                <div className="flex items-center justify-between">
                  <span>Coupon {order.couponCode}</span>
                  <span className="text-emerald-700">
                    -{currency}
                    {order.couponDiscount}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between pt-2.5 border-t border-gray-100">
                <span className="font-semibold text-gray-900">Total</span>
                <span className="text-base font-bold text-gray-900">
                  {currency}
                  {order.amount}
                </span>
              </div>
            </div>
          </div>

          {/* Shipping address */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 min-w-0">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="w-4 h-4 flex-shrink-0" />
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">
              {order.fulfillment === "pickup" ? "Store pickup" : "Shipping Address"}
            </h2>
          </div>
          <div className="text-sm text-gray-600 leading-relaxed space-y-0.5 break-words">
            {order.fulfillment === "pickup" ? (
              <>
                <p className="font-medium text-gray-900">
                  {a.firstName} {a.lastName}
                </p>
                <p>Collect this order from the shop.</p>
                {a.phone && <p className="mt-1.5">Phone: {a.phone}</p>}
                {a.email && <p className="truncate">Email: {a.email}</p>}
              </>
            ) : (
              <>
            <p className="font-medium text-gray-900">
              {a.firstName} {a.lastName}
            </p>
            {a.street && <p>{a.street}</p>}
            <p>
              {a.city}
              {a.city && a.state ? ", " : ""}
              {a.state} {a.zipcode}
            </p>
            {a.country && <p>{a.country}</p>}
            {a.phone && <p className="mt-1.5">Phone: {a.phone}</p>}
            {a.email && <p className="truncate">Email: {a.email}</p>}
              </>
            )}
          </div>
          </div>

          {/* Payment */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 min-w-0">
            <div className="flex items-center gap-2 mb-3">
              <CreditCard className="w-4 h-4 flex-shrink-0" />
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">
                Payment
              </h2>
            </div>
            <div className="text-sm text-gray-600 space-y-2.5">
              <div className="flex items-center justify-between">
                <span>Method</span>
                <span className="font-medium text-gray-900">
                  {order.paymentMethod}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Status</span>
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    order.payment
                      ? "bg-green-50 text-green-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {order.payment
                    ? "Paid"
                    : order.fulfillment === "pickup" && order.paymentMethod === "COD"
                      ? "Pay at store"
                      : order.paymentMethod === "COD"
                        ? "Pay on Delivery"
                        : "Pending"}
                </span>
              </div>
              {isRefunded && (
                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <span>Refund</span>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-green-50 text-green-700">
                    {currency}
                    {order.refundAmount || "in wallet"}
                  </span>
                </div>
              )}
              {order.walletUsed > 0 && (
                <div className="flex items-center justify-between">
                  <span>Wallet used</span>
                  <span className="font-medium text-gray-900">
                    {currency}
                    {order.walletUsed}
                  </span>
                </div>
              )}
            </div>
          </div>

          {(canAskReturn || canAskRefund || canAskExchange || order.returnRequest) && (
            <div className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">
                Return & refund
              </h2>
              {order.returnRequest && (
                <p className="mt-2 text-sm text-gray-600">
                  {order.returnRequest.type === "exchange"
                    ? "Size exchange"
                    : order.returnRequest.type === "return"
                      ? "Return"
                      : "Refund"}{" "}
                  request is{" "}
                  <span className="font-medium text-gray-900">
                    {order.returnRequest.status}
                  </span>
                  .
                  {order.returnRequest.type === "exchange"
                    ? " The new size is sent after approval. No extra charge."
                    : ` Amount ${currency}${order.returnRequest.amount} goes to your wallet once approved.`}
                </p>
              )}
              {order.returnRequest?.exchangeItems?.length > 0 && (
                <ul className="mt-2 text-xs text-gray-500 space-y-1">
                  {order.returnRequest.exchangeItems.map((line) => (
                    <li key={`${line.itemIndex}-${line.newSize}`}>
                      {line.name}: {line.oldSize} → {line.newSize}
                    </li>
                  ))}
                </ul>
              )}
              {(canAskReturn || canAskRefund || canAskExchange) && (
                <div className="mt-3 flex flex-col gap-2">
                  {canAskExchange && (
                    <button
                      onClick={() => {
                        setRequestType("exchange");
                        setRequestReason("Wrong size");
                        setExchangeSizes({});
                        setRequestOpen(true);
                      }}
                      className="w-full rounded-xl border border-gray-900 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-gray-900 hover:bg-gray-900 hover:text-white"
                    >
                      Exchange size
                    </button>
                  )}
                  {canAskReturn && (
                    <button
                      onClick={() => {
                        setRequestType("return");
                        setRequestOpen(true);
                      }}
                      className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-gray-800 hover:bg-gray-50"
                    >
                      Request return
                    </button>
                  )}
                  {canAskRefund && (
                    <button
                      onClick={() => {
                        setRequestType("refund");
                        setRequestOpen(true);
                      }}
                      className="w-full rounded-xl bg-gray-900 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-black"
                    >
                      Request refund
                    </button>
                  )}
                  <p className="text-[11px] text-gray-400">
                    Delivered orders can be returned or exchanged for another size within 7 days. Refunds go to your wallet. Size exchanges are free.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Cancel button — desktop only */}
          {canCancel && (
            <button
              onClick={() => setCancelOpen(true)}
              className="hidden lg:flex w-full items-center justify-center gap-1.5 border border-red-200 bg-red-50 px-5 py-3 text-xs font-semibold tracking-wider uppercase rounded-xl text-red-600 hover:bg-red-600 hover:text-white transition-all duration-200"
            >
              Cancel Order
            </button>
          )}
        </div>
      </div>

      {/* ── Sticky cancel bar — mobile ──────────────────────────────────────── */}
      {canCancel && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-gray-100 bg-white/95 backdrop-blur-sm px-4 py-3">
          <button
            onClick={() => setCancelOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 border border-red-200 bg-red-50 px-5 py-3 text-xs font-semibold tracking-wider uppercase rounded-xl text-red-600 active:bg-red-600 active:text-white transition-all duration-200"
          >
            Cancel Order
          </button>
        </div>
      )}

      {requestOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !requestLoading && setRequestOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-gray-900">
              {requestType === "exchange"
                ? "Exchange size"
                : requestType === "return"
                  ? "Request a return"
                  : "Request a refund"}
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              {requestType === "exchange"
                ? "Pick a new size. After approval we send that size and take the old one back."
                : "After approval, the amount is added to your wallet."}
            </p>
            {requestType === "exchange" && (
              <div className="mt-4 space-y-3">
                {order.items.map((item, index) => {
                  const live = products.find((product) => product._id === item._id);
                  const color = item.color || "";
                  const stock = live?.stock || [];
                  const sizes = (live?.sizes?.length ? live.sizes : item.sizes || []).filter((size) => {
                    if (size === item.size) return false;
                    if (!stock.length) return true;
                    const row = stock.find(
                      (entry) => entry.size === size && String(entry.color || "") === color,
                    );
                    return row && row.quantity > 0;
                  });
                  return (
                    <label key={`${item._id}-${color}-${item.size}-${index}`} className="block text-xs font-medium text-gray-500">
                      {item.name} · now {color ? `${color} / ${item.size}` : item.size}
                      <select
                        value={exchangeSizes[index] || ""}
                        onChange={(e) =>
                          setExchangeSizes((prev) => ({
                            ...prev,
                            [index]: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800"
                      >
                        <option value="">Keep this size</option>
                        {sizes.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              </div>
            )}
            <label className="mt-4 block text-xs font-medium text-gray-500">
              Reason
              <select
                value={requestReason}
                onChange={(e) => setRequestReason(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800"
              >
                <option>Wrong size</option>
                <option>Damaged item</option>
                <option>Not as described</option>
                <option>Changed my mind</option>
                <option>Other</option>
              </select>
            </label>
            <label className="mt-3 block text-xs font-medium text-gray-500">
              Note
              <textarea
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800"
                placeholder="Tell us what happened"
              />
            </label>
            <div className="mt-4 flex gap-3">
              <button
                onClick={() => setRequestOpen(false)}
                disabled={requestLoading}
                className="flex-1 rounded-lg border border-gray-200 py-2.5 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                onClick={submitRequest}
                disabled={requestLoading}
                className="flex-1 rounded-lg bg-gray-900 py-2.5 text-sm font-medium text-white disabled:opacity-60"
              >
                {requestLoading ? "Submitting..." : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Cancel modal ───────────────────────────────────────────────────── */}
      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !cancelLoading && setCancelOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
                <AlertTriangle className="h-7 w-7 text-red-500" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">
                Cancel Order?
              </h3>
              <p className="text-sm text-gray-500">
                This action cannot be undone.
              </p>
              <div className="mt-3 flex w-full gap-3">
                <button
                  onClick={() => setCancelOpen(false)}
                  disabled={cancelLoading}
                  className="flex-1 rounded-lg border border-gray-200 py-2.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
                >
                  Keep Order
                </button>
                <button
                  onClick={cancelOrder}
                  disabled={cancelLoading}
                  className="flex-1 rounded-lg bg-red-500 py-2.5 text-sm font-medium text-white hover:bg-red-600 disabled:opacity-50"
                >
                  {cancelLoading ? "Cancelling..." : "Cancel Order"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderDetails;
