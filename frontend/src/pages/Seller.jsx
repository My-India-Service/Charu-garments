import React, { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import http from "../api/http";
import { toast } from "react-hot-toast";
import Title from "../components/Title";
import SellerProductForm from "./SellerProductForm";
import { ShopContext } from "../context/ShopContext";

const carrierLabel = (carrier) =>
  carrier === "nimbuspost"
    ? "NimbusPost"
    : carrier === "ithink"
      ? "iThink Logistics"
      : carrier === "charu_fleet"
        ? "Charu Store Logistics"
        : "Shiprocket";

const statusLabel = {
  pending: "Waiting for approval",
  live: "Live",
  rejected: "Rejected",
};

const Seller = () => {
  const { backendUrl, token, currency } = useContext(ShopContext);
  const [shop, setShop] = useState(null);
  const [form, setForm] = useState({ shopName: "", shopPhone: "" });
  const [shopForm, setShopForm] = useState({ shopName: "", shopPhone: "" });
  const [sending, setSending] = useState(false);
  const [savingShop, setSavingShop] = useState(false);
  const [tab, setTab] = useState("products");
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [savingShipping, setSavingShipping] = useState(false);
  const [shipping, setShipping] = useState({
    shippingMode: "charustore",
    ownCourierName: "",
    pickupPhone: "",
    pickupStreet: "",
    pickupCity: "",
    pickupState: "",
    pickupPincode: "",
  });
  const [trackingDraft, setTrackingDraft] = useState({});

  const loadShop = async () => {
    const response = await http.get("/api/seller/me", { headers: { token } });
    if (response.data.success) {
      const next = response.data.shop;
      setShop(next);
      setShopForm({
        shopName: next.shopName || "",
        shopPhone: next.shopPhone || "",
      });
      setShipping({
        shippingMode: next.shippingMode === "own" ? "own" : "charustore",
        ownCourierName: next.ownCourierName || "",
        pickupPhone: next.pickupPhone || "",
        pickupStreet: next.pickupStreet || "",
        pickupCity: next.pickupCity || "",
        pickupState: next.pickupState || "",
        pickupPincode: next.pickupPincode || "",
      });
    } else toast.error(response.data.message);
  };

  const loadDesk = async () => {
    const [productRes, orderRes] = await Promise.all([
      http.get("/api/seller/products", { headers: { token } }),
      http.get("/api/seller/orders", { headers: { token } }),
    ]);
    if (productRes.data.success) setProducts(productRes.data.products || []);
    if (orderRes.data.success) setOrders(orderRes.data.orders || []);
  };

  useEffect(() => {
    if (!token) return;
    loadShop().catch(() => toast.error("Could not load your shop"));
  }, [token]);

  useEffect(() => {
    if (shop?.sellerStatus === "approved") {
      loadDesk().catch(() => toast.error("Could not load shop details"));
    }
  }, [shop?.sellerStatus]);

  const apply = async (event) => {
    event.preventDefault();
    setSending(true);
    try {
      const response = await http.post("/api/seller/apply", form, {
        headers: { token },
      });
      if (response.data.success) {
        toast.success(response.data.message);
        setShop(response.data.shop);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not send the application");
    } finally {
      setSending(false);
    }
  };

  const saveShop = async (event) => {
    event.preventDefault();
    setSavingShop(true);
    try {
      const response = await http.post("/api/seller/shop", shopForm, {
        headers: { token },
      });
      if (response.data.success) {
        toast.success(response.data.message);
        setShop(response.data.shop);
        await loadDesk();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update shop");
    } finally {
      setSavingShop(false);
    }
  };

  const saveShipping = async (event) => {
    event.preventDefault();
    setSavingShipping(true);
    try {
      const response = await http.post("/api/seller/shipping", shipping, {
        headers: { token },
      });
      if (response.data.success) {
        toast.success(response.data.message);
        setShop(response.data.shop);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save shipping");
    } finally {
      setSavingShipping(false);
    }
  };

  const updateShipment = async (order, status) => {
    const draft = trackingDraft[order._id] || {};
    setBusyId(order._id + status);
    try {
      const response = await http.post(
        "/api/seller/order-status",
        {
          orderId: order._id,
          status,
          courierName: draft.courierName || order.shipment?.courierName || "",
          trackingId: draft.trackingId || "",
          trackingUrl: draft.trackingUrl || "",
        },
        { headers: { token } },
      );
      if (response.data.success) {
        toast.success(response.data.message);
        await loadDesk();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update shipping");
    } finally {
      setBusyId("");
    }
  };

  const removeProduct = async (product) => {
    if (!window.confirm(`Remove “${product.name}” from your shop?`)) return;
    setBusyId(product._id);
    try {
      const response = await http.post(
        "/api/seller/product/remove",
        { id: product._id },
        { headers: { token } },
      );
      if (response.data.success) {
        toast.success(response.data.message);
        if (editing?._id === product._id) setEditing(null);
        await loadDesk();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not remove product");
    } finally {
      setBusyId("");
    }
  };

  const toggleProduct = async (product) => {
    setBusyId(product._id);
    try {
      const response = await http.post(
        "/api/seller/product/status",
        { id: product._id, active: product.active === false },
        { headers: { token } },
      );
      if (response.data.success) {
        toast.success(response.data.message);
        await loadDesk();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update product");
    } finally {
      setBusyId("");
    }
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <Title text1="BECOME A" text2="SELLER" />
        <p className="mt-4 text-sm text-[#8A8178]">Sign in to open a shop on Charu Garments.</p>
        <Link to="/login" className="btn btn-pill mt-6 bg-[#1C1917] px-5 py-2.5 text-sm text-white hover:bg-black">
          Sign in
        </Link>
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-16">
        <span className="h-7 w-7 rounded-full border-2 border-[#E6DFD6] border-t-[#7A3030] animate-spin" />
        <p className="text-sm text-[#8A8178]">Loading your shop</p>
      </div>
    );
  }

  if (shop.sellerStatus !== "approved") {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Title text1="BECOME A" text2="SELLER" />
        {shop.sellerStatus === "pending" && (
          <p className="mt-6 rounded-2xl bg-white p-5 text-sm leading-6 text-[#3F3832]">
            {shop.shopName} is waiting for approval. You can add products after Charu approves the shop.
          </p>
        )}
        {shop.sellerStatus === "blocked" && (
          <p className="mt-6 rounded-2xl bg-white p-5 text-sm leading-6 text-[#7A3030]">
            This shop is blocked. You cannot add products right now.
          </p>
        )}
        {shop.sellerStatus === "none" && (
          <form onSubmit={apply} className="mt-6 space-y-4 rounded-2xl border border-[#E6DFD6] bg-white p-5 shadow-sm transition duration-200 hover:shadow-md">
            <p className="text-sm leading-6 text-[#8A8178]">
              Sell on this website. Customers still pay Charu. Your products show “Sold by” your shop name after approval.
            </p>
            <label className="block text-sm">
              Shop name
              <input
                className="mt-1 w-full rounded-xl border border-[#E6DFD6] px-3 py-2.5"
                value={form.shopName}
                onChange={(e) => setForm((data) => ({ ...data, shopName: e.target.value }))}
              />
            </label>
            <label className="block text-sm">
              Shop phone
              <input
                className="mt-1 w-full rounded-xl border border-[#E6DFD6] px-3 py-2.5"
                inputMode="numeric"
                maxLength={10}
                value={form.shopPhone}
                onChange={(e) =>
                  setForm((data) => ({
                    ...data,
                    shopPhone: e.target.value.replace(/\D/g, "").slice(0, 10),
                  }))
                }
              />
            </label>
            <button disabled={sending} className="btn btn-pill bg-[#1C1917] px-5 py-2.5 text-sm text-white hover:bg-black">
              {sending ? "Sending..." : "Apply"}
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="py-8">
      <Title text1={shop.shopName} text2="SHOP" />
      <p className="mt-2 text-sm text-[#8A8178]">
        Pack your own items and mark them ready to dispatch. Use your courier, or Charu Store shipping
        ({carrierLabel(shop.platformCarrier)}). Customer delivery charges stay as they are.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {["products", "orders", "shipping", "shop"].map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setTab(item);
              setAdding(false);
              setEditing(null);
            }}
            className={`btn btn-pill px-4 py-2 text-sm capitalize transition hover:-translate-y-0.5 ${
              tab === item
                ? "bg-[#1C1917] text-white hover:bg-black"
                : "bg-white hover:bg-stone-100 hover:shadow-sm"
            }`}
          >
            {item === "shop" ? "Shop details" : item}
          </button>
        ))}
      </div>

      {tab === "shop" && (
        <form onSubmit={saveShop} className="mt-6 max-w-lg space-y-4 rounded-2xl border border-[#E6DFD6] bg-white p-5 shadow-sm transition duration-200 hover:shadow-md">
          <p className="text-sm leading-6 text-[#8A8178]">
            Update only your store info. Other sellers’ shops stay private.
          </p>
          <label className="block text-sm">
            Shop name
            <input
              className="mt-1 w-full rounded-xl border border-[#E6DFD6] px-3 py-2.5"
              value={shopForm.shopName}
              onChange={(e) =>
                setShopForm((data) => ({ ...data, shopName: e.target.value }))
              }
              required
            />
          </label>
          <label className="block text-sm">
            Shop phone
            <input
              className="mt-1 w-full rounded-xl border border-[#E6DFD6] px-3 py-2.5"
              inputMode="numeric"
              maxLength={10}
              value={shopForm.shopPhone}
              onChange={(e) =>
                setShopForm((data) => ({
                  ...data,
                  shopPhone: e.target.value.replace(/\D/g, "").slice(0, 10),
                }))
              }
              required
            />
          </label>
          <button
            disabled={savingShop}
            className="btn btn-pill bg-[#1C1917] px-5 py-2.5 text-sm text-white hover:bg-black"
          >
            {savingShop ? "Saving..." : "Save shop details"}
          </button>
        </form>
      )}

      {tab === "shipping" && (
        <form onSubmit={saveShipping} className="mt-6 max-w-lg space-y-4 rounded-2xl border border-[#E6DFD6] bg-white p-5 shadow-sm transition duration-200 hover:shadow-md">
          <p className="text-sm leading-6 text-[#8A8178]">
            New orders use this choice. Orders already placed keep the shipping method they were placed with.
          </p>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="radio"
              name="shippingMode"
              checked={shipping.shippingMode !== "own"}
              onChange={() => setShipping((data) => ({ ...data, shippingMode: "charustore" }))}
            />
            <span>
              <span className="block font-medium">Charu Store shipping</span>
              <span className="text-[#8A8178]">
                Charu books {carrierLabel(shop.platformCarrier)} when you mark the order ready to dispatch.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="radio"
              name="shippingMode"
              checked={shipping.shippingMode === "own"}
              onChange={() => setShipping((data) => ({ ...data, shippingMode: "own" }))}
            />
            <span>
              <span className="block font-medium">My own courier</span>
              <span className="text-[#8A8178]">You choose the courier and share the tracking number.</span>
            </span>
          </label>
          {shipping.shippingMode === "own" && (
            <label className="block text-sm">
              Courier name
              <input
                className="mt-1 w-full rounded-xl border border-[#E6DFD6] px-3 py-2.5"
                value={shipping.ownCourierName}
                onChange={(e) => setShipping((data) => ({ ...data, ownCourierName: e.target.value }))}
                required
              />
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm sm:col-span-2">
              Pickup street
              <input
                className="mt-1 w-full rounded-xl border border-[#E6DFD6] px-3 py-2.5"
                value={shipping.pickupStreet}
                onChange={(e) => setShipping((data) => ({ ...data, pickupStreet: e.target.value }))}
              />
            </label>
            <label className="block text-sm">
              City
              <input
                className="mt-1 w-full rounded-xl border border-[#E6DFD6] px-3 py-2.5"
                value={shipping.pickupCity}
                onChange={(e) => setShipping((data) => ({ ...data, pickupCity: e.target.value }))}
              />
            </label>
            <label className="block text-sm">
              State
              <input
                className="mt-1 w-full rounded-xl border border-[#E6DFD6] px-3 py-2.5"
                value={shipping.pickupState}
                onChange={(e) => setShipping((data) => ({ ...data, pickupState: e.target.value }))}
              />
            </label>
            <label className="block text-sm">
              Pincode
              <input
                className="mt-1 w-full rounded-xl border border-[#E6DFD6] px-3 py-2.5"
                inputMode="numeric"
                maxLength={6}
                value={shipping.pickupPincode}
                onChange={(e) =>
                  setShipping((data) => ({
                    ...data,
                    pickupPincode: e.target.value.replace(/\D/g, "").slice(0, 6),
                  }))
                }
              />
            </label>
            <label className="block text-sm">
              Pickup phone
              <input
                className="mt-1 w-full rounded-xl border border-[#E6DFD6] px-3 py-2.5"
                inputMode="numeric"
                maxLength={10}
                value={shipping.pickupPhone}
                onChange={(e) =>
                  setShipping((data) => ({
                    ...data,
                    pickupPhone: e.target.value.replace(/\D/g, "").slice(0, 10),
                  }))
                }
              />
            </label>
          </div>
          <button
            disabled={savingShipping}
            className="btn btn-pill bg-[#1C1917] px-5 py-2.5 text-sm text-white hover:bg-black"
          >
            {savingShipping ? "Saving..." : "Save shipping"}
          </button>
        </form>
      )}

      {tab === "products" && (
        <div className="mt-6 space-y-4">
          {!adding && !editing && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="btn btn-pill bg-[#7A3030] px-4 py-2 text-sm text-white hover:bg-[#5f2424]"
            >
              Add product
            </button>
          )}
          {(adding || editing) && (
            <SellerProductForm
              backendUrl={backendUrl}
              token={token}
              product={editing}
              onCancel={() => {
                setAdding(false);
                setEditing(null);
              }}
              onSaved={() => {
                setAdding(false);
                setEditing(null);
                loadDesk();
              }}
            />
          )}
          <div className="grid gap-3">
            {products.map((item) => (
              <div key={item._id} className="flex gap-3 rounded-2xl border border-[#E6DFD6] bg-white p-3 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                <img
                  src={item.image?.[0]}
                  alt=""
                  className="h-20 w-16 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.name}</p>
                  <p className="text-sm text-[#7A3030]">
                    {currency}
                    {item.price}
                  </p>
                  <p className="text-xs text-[#8A8178]">
                    {statusLabel[item.listingStatus] || item.listingStatus}
                    {item.listingStatus === "live" && item.active === false
                      ? " · Hidden"
                      : ""}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2 self-start">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(item);
                      setAdding(false);
                    }}
                    className="text-sm underline"
                  >
                    Edit
                  </button>
                  {item.listingStatus === "live" && (
                    <button
                      type="button"
                      disabled={busyId === item._id}
                      onClick={() => toggleProduct(item)}
                      className="text-sm text-[#8A8178] underline disabled:opacity-50"
                    >
                      {item.active === false ? "Show" : "Hide"}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === item._id}
                    onClick={() => removeProduct(item)}
                    className="text-sm text-[#7A3030] underline disabled:opacity-50"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
            {!products.length && (
              <p className="text-sm text-[#8A8178]">No products yet.</p>
            )}
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="mt-6 space-y-4">
          {orders.map((order) => {
            const address = order.address || {};
            const name = [address.firstName, address.lastName].filter(Boolean).join(" ");
            return (
              <article key={order._id} className="rounded-2xl border border-[#E6DFD6] bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">
                    {name || "Customer"} · {address.phone}
                  </p>
                  <p className="text-xs uppercase tracking-wide text-[#7A3030]">
                    {order.status}
                  </p>
                </div>
                <p className="mt-1 text-sm text-[#8A8178]">
                  {order.fulfillment === "pickup"
                    ? "Pickup from store"
                    : [address.street, address.city, address.state, address.zipcode]
                        .filter(Boolean)
                        .join(", ")}
                </p>
                <ul className="mt-3 space-y-2">
                  {order.items.map((item, index) => (
                    <li key={index} className="text-sm">
                      {item.name} ·{" "}
                      {item.color ? `${item.color} / ${item.size}` : item.size} · Qty{" "}
                      {item.quantity}
                    </li>
                  ))}
                </ul>
                {order.shipment && (
                  <div className="mt-4 border-t border-[#E6DFD6] pt-3 text-sm">
                    <p>
                      {order.shipment.shippingMode === "own"
                        ? `Your courier${order.shipment.courierName ? ` · ${order.shipment.courierName}` : ""}`
                        : `Charu Store shipping · ${carrierLabel(order.shipment.carrier)}`}
                    </p>
                    <p className="mt-1 text-[#7A3030]">{order.shipment.status}</p>
                    {(order.shipment.awb || order.shipment.trackingId) && (
                      <p className="mt-1 text-[#8A8178]">
                        Tracking {order.shipment.awb || order.shipment.trackingId}
                      </p>
                    )}
                    {order.shipment.status === "Order Placed" && (
                      <button
                        type="button"
                        disabled={busyId === order._id + "Packing"}
                        onClick={() => updateShipment(order, "Packing")}
                        className="btn btn-pill mt-3 bg-[#1C1917] px-4 py-2 text-sm text-white hover:bg-black"
                      >
                        {busyId === order._id + "Packing" ? "Saving..." : "Mark packing"}
                      </button>
                    )}
                    {order.shipment.status === "Packing" && (
                      <div className="mt-3 space-y-2">
                        {order.shipment.shippingMode === "own" && (
                          <>
                            <input
                              className="w-full rounded-xl border border-[#E6DFD6] px-3 py-2"
                              placeholder="Courier name"
                              value={trackingDraft[order._id]?.courierName ?? order.shipment.courierName ?? ""}
                              onChange={(e) =>
                                setTrackingDraft((data) => ({
                                  ...data,
                                  [order._id]: { ...data[order._id], courierName: e.target.value },
                                }))
                              }
                            />
                            <input
                              className="w-full rounded-xl border border-[#E6DFD6] px-3 py-2"
                              placeholder="Tracking number"
                              value={trackingDraft[order._id]?.trackingId || ""}
                              onChange={(e) =>
                                setTrackingDraft((data) => ({
                                  ...data,
                                  [order._id]: { ...data[order._id], trackingId: e.target.value },
                                }))
                              }
                            />
                            <input
                              className="w-full rounded-xl border border-[#E6DFD6] px-3 py-2"
                              placeholder="Tracking link (optional)"
                              value={trackingDraft[order._id]?.trackingUrl || ""}
                              onChange={(e) =>
                                setTrackingDraft((data) => ({
                                  ...data,
                                  [order._id]: { ...data[order._id], trackingUrl: e.target.value },
                                }))
                              }
                            />
                          </>
                        )}
                        <button
                          type="button"
                          disabled={busyId === order._id + "Ready to Dispatch"}
                          onClick={() => updateShipment(order, "Ready to Dispatch")}
                          className="btn btn-pill bg-[#7A3030] px-4 py-2 text-sm text-white hover:bg-[#5f2424]"
                        >
                          {busyId === order._id + "Ready to Dispatch" ? "Saving..." : "Ready to dispatch"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
          {!orders.length && (
            <p className="text-sm text-[#8A8178]">No orders for your products yet.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default Seller;
