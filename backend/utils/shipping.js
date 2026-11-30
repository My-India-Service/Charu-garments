import userModel from "../models/userModel.js";
import orderModel from "../models/orderModel.js";
import { getDeliverySettings } from "./delivery.js";

const STATUSES = [
  "Order Placed",
  "Packing",
  "Ready to Dispatch",
  "Shipped",
  "Out for delivery",
  "Delivered",
  "Cancelled",
];

const RANK = {
  "Order Placed": 0,
  Packing: 1,
  "Ready to Dispatch": 2,
  Shipped: 3,
  "Out for delivery": 4,
  Delivered: 5,
  Cancelled: 6,
};

const tokenCache = new Map();

const digits = (value) => String(value || "").replace(/\D/g, "");

const carrierName = (carrier) =>
  carrier === "nimbuspost" ? "NimbusPost" : carrier === "shiprocket" ? "Shiprocket" : "";

export const activeCarrier = (settings) =>
  settings?.carrier === "nimbuspost" ? "nimbuspost" : "shiprocket";

const credentials = (settings) => ({
  shiprocketEmail: String(settings?.shiprocketEmail || process.env.SHIPROCKET_EMAIL || "").trim(),
  shiprocketPassword: String(settings?.shiprocketPassword || process.env.SHIPROCKET_PASSWORD || ""),
  nimbusEmail: String(settings?.nimbusEmail || process.env.NIMBUSPOST_EMAIL || "").trim(),
  nimbusPassword: String(settings?.nimbusPassword || process.env.NIMBUSPOST_PASSWORD || ""),
});

const sellerMap = (sellers) => {
  const map = new Map();
  for (const seller of sellers) map.set(String(seller._id), seller);
  return map;
};

const pickupFrom = (seller, settings, isCharu) => {
  if (!isCharu && seller) {
    return {
      name: seller.shopName || "Store",
      phone: digits(seller.pickupPhone || seller.shopPhone).slice(-10),
      street: seller.pickupStreet || "",
      city: seller.pickupCity || "",
      state: seller.pickupState || "",
      pincode: digits(seller.pickupPincode).slice(0, 6),
    };
  }
  return {
    name: settings?.pickupName || "Charu Store",
    phone: digits(settings?.pickupPhone).slice(-10),
    street: settings?.pickupStreet || "",
    city: settings?.pickupCity || "",
    state: settings?.pickupState || "",
    pincode: digits(settings?.pickupPincode).slice(0, 6),
  };
};

export const composeShipments = (order, sellers, settings) => {
  const grouped = new Map();
  for (const item of order.items || []) {
    const sellerId = String(item.sellerId || "");
    if (!grouped.has(sellerId)) grouped.set(sellerId, []);
    grouped.get(sellerId).push(item);
  }
  const byId = sellerMap(sellers);
  const carrier = activeCarrier(settings);
  const seed = STATUSES.includes(order.status) ? order.status : "Order Placed";
  const when = order.date || Date.now();

  return [...grouped.entries()].map(([sellerId, items]) => {
    const seller = byId.get(sellerId);
    const isCharu = !sellerId;
    const mode = isCharu || seller?.shippingMode !== "own" ? "charustore" : "own";
    return {
      sellerId,
      sellerName: isCharu
        ? "Charu Store"
        : seller?.shopName || items[0]?.sellerName || "Store",
      sellerEmail: isCharu
        ? String(process.env.ADMIN_EMAIL || "").trim()
        : seller?.email || "",
      status: seed,
      shippingMode: mode,
      carrier: mode === "own" ? "own" : carrier,
      courierName: mode === "own" ? seller?.ownCourierName || "" : carrierName(carrier),
      trackingId: "",
      trackingUrl: "",
      awb: "",
      shipmentId: "",
      carrierError: "",
      history: [{ status: seed, date: when, note: "Order received" }],
    };
  });
};

export const attachShipments = async (orders) => {
  const missing = orders.filter((order) => !order.shipments?.length);
  if (!missing.length) return orders;

  const ids = [
    ...new Set(
      missing.flatMap((order) =>
        (order.items || []).map((item) => String(item.sellerId || "")).filter(Boolean),
      ),
    ),
  ];
  const sellers = ids.length
    ? await userModel
        .find({ _id: { $in: ids } })
        .select(
          "email shopName shopPhone shippingMode ownCourierName pickupPhone pickupStreet pickupCity pickupState pickupPincode",
        )
    : [];
  const settings = await getDeliverySettings();
  for (const order of missing) {
    order.shipments = composeShipments(order, sellers, settings);
    await order.save();
  }
  return orders;
};

const lineValue = (item) => {
  const qty = Number(item.quantity) || 1;
  if (item.lineTotal != null) return Number(item.lineTotal) || 0;
  return (Number(item.price) || 0) * qty;
};

const shipmentItems = (order, sellerId) =>
  (order.items || []).filter((item) => String(item.sellerId || "") === String(sellerId || ""));

const shipmentAmount = (order, sellerId) => {
  const items = shipmentItems(order, sellerId);
  const groups = new Set((order.items || []).map((item) => String(item.sellerId || "")));
  if (groups.size <= 1) return Number(order.payableAmount ?? order.amount) || 0;
  return items.reduce((sum, item) => sum + lineValue(item), 0);
};

const customerAddress = (order) => {
  const address = order.address || {};
  return {
    firstName: address.firstName || "Customer",
    lastName: address.lastName || ".",
    email: address.email || "",
    phone: digits(address.phone).slice(-10),
    street: address.street || "",
    city: address.city || "",
    state: address.state || "",
    pincode: digits(address.zipcode || address.pincode).slice(0, 6),
    country: address.country || "India",
  };
};

const assertAddress = (label, address) => {
  if (!address.phone || address.phone.length < 10) {
    throw new Error(`${label} needs a 10-digit phone`);
  }
  if (!address.street || !address.city || !address.state || address.pincode.length !== 6) {
    throw new Error(`${label} needs street, city, state, and a 6-digit pincode`);
  }
};

const readBody = async (response) => {
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text.slice(0, 180) };
  }
  if (!response.ok) {
    const message = data.message || data.error || data.msg || `Courier API returned ${response.status}`;
    throw new Error(typeof message === "string" ? message : JSON.stringify(message).slice(0, 180));
  }
  return data;
};

const cachedToken = async (key, loader) => {
  const hit = tokenCache.get(key);
  if (hit && hit.until > Date.now()) return hit.token;
  const token = await loader();
  tokenCache.set(key, { token, until: Date.now() + 20 * 60 * 60 * 1000 });
  return token;
};

const shiprocketToken = (email, password) =>
  cachedToken(`shiprocket:${email}`, async () => {
    const data = await readBody(
      await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      }),
    );
    if (!data.token) throw new Error("Shiprocket login did not return a token");
    return data.token;
  });

const nimbusToken = (email, password) =>
  cachedToken(`nimbus:${email}`, async () => {
    const data = await readBody(
      await fetch("https://api.nimbuspost.com/v1/users/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      }),
    );
    const token = typeof data.data === "string" ? data.data : data.data?.token || data.token;
    if (!token) throw new Error("NimbusPost login did not return a token");
    return token;
  });

const stamp = (date) => {
  const value = new Date(date || Date.now());
  const pad = (part) => String(part).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ${pad(value.getHours())}:${pad(value.getMinutes())}`;
};

const bookShiprocket = async ({ order, shipment, settings, pickup, drop, amount, items }) => {
  const creds = credentials(settings);
  if (!creds.shiprocketEmail || !creds.shiprocketPassword) {
    throw new Error("Add Shiprocket email and password in Delivery settings");
  }
  const token = await shiprocketToken(creds.shiprocketEmail, creds.shiprocketPassword);
  const orderId = `${String(order._id).slice(-8)}-${digits(shipment.sellerId).slice(-4) || "charu"}`;
  const created = await readBody(
    await fetch("https://apiv2.shiprocket.in/v1/external/orders/create/adhoc", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        order_id: orderId,
        order_date: stamp(order.date),
        pickup_location: settings.shiprocketPickup || "Primary",
        billing_customer_name: drop.firstName,
        billing_last_name: drop.lastName,
        billing_address: drop.street,
        billing_city: drop.city,
        billing_pincode: drop.pincode,
        billing_state: drop.state,
        billing_country: drop.country,
        billing_email: drop.email || creds.shiprocketEmail,
        billing_phone: drop.phone,
        shipping_is_billing: true,
        order_items: items.map((item, index) => ({
          name: item.name || "Item",
          sku: String(item._id || item.productId || index + 1),
          units: Number(item.quantity) || 1,
          selling_price: lineValue(item) / (Number(item.quantity) || 1),
        })),
        payment_method: order.paymentMethod === "COD" && !order.payment ? "COD" : "Prepaid",
        sub_total: amount,
        length: 10,
        breadth: 10,
        height: 10,
        weight: 0.5,
      }),
    }),
  );
  const shipmentId = String(created.shipment_id || created.shipmentId || "");
  let awb = created.awb_code || "";
  let courier = created.courier_name || "Shiprocket";
  if (shipmentId && !awb) {
    const assigned = await readBody(
      await fetch("https://apiv2.shiprocket.in/v1/external/courier/assign/awb", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ shipment_id: shipmentId }),
      }),
    );
    const data = assigned.response?.data || assigned.data || assigned;
    awb = data.awb_code || data.awb || awb;
    courier = data.courier_name || courier;
    if (!awb && assigned.awb_assign_status === 0) {
      throw new Error(assigned.message || "Shiprocket could not assign a courier");
    }
  }
  return {
    carrier: "shiprocket",
    shipmentId,
    awb: String(awb || ""),
    courierName: courier || "Shiprocket",
    trackingUrl: awb ? `https://shiprocket.co/tracking/${awb}` : "",
  };
};

const bookNimbus = async ({ order, shipment, settings, pickup, drop, amount, items }) => {
  const creds = credentials(settings);
  if (!creds.nimbusEmail || !creds.nimbusPassword) {
    throw new Error("Add NimbusPost email and password in Delivery settings");
  }
  assertAddress(`${shipment.sellerName} pickup`, pickup);
  const token = await nimbusToken(creds.nimbusEmail, creds.nimbusPassword);
  const created = await readBody(
    await fetch("https://api.nimbuspost.com/v1/shipments", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        order_number: `${String(order._id).slice(-8)}-${digits(shipment.sellerId).slice(-4) || "charu"}`,
        payment_type: order.paymentMethod === "COD" && !order.payment ? "cod" : "prepaid",
        order_amount: amount,
        package_weight: 500,
        package_length: 10,
        package_breadth: 10,
        package_height: 10,
        request_auto_pickup: "yes",
        consignee: {
          name: `${drop.firstName} ${drop.lastName}`.trim(),
          address: drop.street,
          city: drop.city,
          state: drop.state,
          pincode: drop.pincode,
          phone: drop.phone,
        },
        pickup: {
          warehouse_name: pickup.name,
          name: pickup.name,
          address: pickup.street,
          city: pickup.city,
          state: pickup.state,
          pincode: pickup.pincode,
          phone: pickup.phone,
        },
        order_items: items.map((item) => ({
          name: item.name || "Item",
          qty: Number(item.quantity) || 1,
          price: lineValue(item) / (Number(item.quantity) || 1),
        })),
      }),
    }),
  );
  const data = created.data || created;
  const awb = String(data.awb_number || data.awb || "");
  return {
    carrier: "nimbuspost",
    shipmentId: String(data.shipment_id || data.id || ""),
    awb,
    courierName: data.courier_name || "NimbusPost",
    trackingUrl: awb ? `https://ship.nimbuspost.com/shipping/tracking/${awb}` : "",
  };
};

export const bookShipment = async (order, shipment) => {
  if (shipment.shippingMode !== "charustore") {
    return { booked: false, reason: "This store ships with its own courier" };
  }
  const settings = await getDeliverySettings();
  const carrier = activeCarrier(settings);
  const seller = shipment.sellerId
    ? await userModel
        .findById(shipment.sellerId)
        .select("shopName shopPhone pickupPhone pickupStreet pickupCity pickupState pickupPincode")
    : null;
  const pickup = pickupFrom(seller, settings, !shipment.sellerId);
  const drop = customerAddress(order);
  assertAddress("Customer address", drop);
  const items = shipmentItems(order, shipment.sellerId);
  const amount = Math.max(1, Math.round(shipmentAmount(order, shipment.sellerId)));
  try {
    const booked =
      carrier === "nimbuspost"
        ? await bookNimbus({ order, shipment, settings, pickup, drop, amount, items })
        : await bookShiprocket({ order, shipment, settings, pickup, drop, amount, items });
    return { booked: true, ...booked };
  } catch (error) {
    tokenCache.clear();
    return { booked: false, carrier, error: error.message };
  }
};

export const applyBooking = (shipment, result) => {
  shipment.carrier = result.carrier || shipment.carrier;
  if (result.booked) {
    shipment.shipmentId = result.shipmentId || shipment.shipmentId;
    shipment.awb = result.awb || shipment.awb;
    shipment.trackingId = result.awb || shipment.trackingId;
    shipment.courierName = result.courierName || shipment.courierName;
    shipment.trackingUrl = result.trackingUrl || shipment.trackingUrl;
    shipment.carrierError = result.awb ? "" : "Shipment created. AWB is not assigned yet.";
    return;
  }
  shipment.carrierError = result.error || result.reason || "Courier booking is pending";
};

const pushStatus = (shipment, status, note) => {
  shipment.status = status;
  shipment.history = shipment.history || [];
  shipment.history.push({ status, date: Date.now(), note: note || "" });
};

export const rollupOrderStatus = (order) => {
  if (["Cancelled", "Delivered", "Shipped", "Out for delivery"].includes(order.status)) return false;
  const ranks = (order.shipments || [])
    .filter((shipment) => shipment.status !== "Cancelled")
    .map((shipment) => RANK[shipment.status] ?? 0);
  if (!ranks.length) return false;
  const min = Math.min(...ranks);
  if (min > 2) return false;
  const next = Object.keys(RANK).find((key) => RANK[key] === min);
  if (!next || (RANK[order.status] ?? 0) >= min) return false;
  order.status = next;
  order.statusHistory = order.statusHistory || [];
  order.statusHistory.push({ status: next, date: Date.now() });
  return true;
};

export const updateSellerShipment = async ({
  seller,
  orderId,
  status,
  courierName,
  trackingId,
  trackingUrl,
}) => {
  if (!["Packing", "Ready to Dispatch"].includes(status)) {
    return { error: "Choose Packing or Ready to Dispatch" };
  }
  const order = await orderModel.findById(orderId);
  if (!order) return { error: "Order not found" };
  if (order.status === "Cancelled") return { error: "This order is cancelled" };
  await attachShipments([order]);
  const shipment = order.shipments.find((row) => String(row.sellerId) === String(seller._id));
  if (!shipment) return { error: "This order has no items from your store" };

  const current = shipment.status;
  const forward =
    (current === "Order Placed" && status === "Packing") ||
    (current === "Packing" && status === "Ready to Dispatch");
  if (!forward) {
    return { error: `${shipment.sellerName} is already ${current}` };
  }

  if (status === "Ready to Dispatch" && shipment.shippingMode === "own") {
    const courier = String(courierName || shipment.courierName || seller.ownCourierName || "").trim();
    if (courier.length < 2) return { error: "Enter your courier name" };
    shipment.courierName = courier;
    shipment.trackingId = String(trackingId || "").trim();
    shipment.trackingUrl = String(trackingUrl || "").trim();
    shipment.carrier = "own";
    shipment.carrierError = "";
  }

  pushStatus(shipment, status, "Updated by store");
  let booking = null;
  if (status === "Ready to Dispatch" && shipment.shippingMode === "charustore") {
    booking = await bookShipment(order, shipment);
    applyBooking(shipment, booking);
  }
  rollupOrderStatus(order);
  await order.save();
  return { order, shipment, booking };
};

export const bookStoreShipment = async (orderId, sellerId) => {
  const order = await orderModel.findById(orderId);
  if (!order) return { error: "Order not found" };
  await attachShipments([order]);
  const shipment = order.shipments.find((row) => String(row.sellerId) === String(sellerId || ""));
  if (!shipment) return { error: "Shipment not found" };
  if (shipment.shippingMode !== "charustore") {
    return { error: `${shipment.sellerName} uses its own courier` };
  }
  const booking = await bookShipment(order, shipment);
  applyBooking(shipment, booking);
  if (booking.booked && shipment.status === "Order Placed") {
    pushStatus(shipment, "Ready to Dispatch", "Booked by Charu Store");
  }
  await order.save();
  return { order, shipment, booking };
};

export const syncCharuShipment = (order, status, note) => {
  const shipments = order.shipments || [];
  const targets =
    status === "Cancelled"
      ? shipments
      : shipments.filter((shipment) => !shipment.sellerId);
  for (const shipment of targets) {
    if (shipment.status === status) continue;
    pushStatus(shipment, status, note || "Updated by Charu Store");
  }
};

export const trackingRows = async () => {
  const orders = await orderModel.find({}).sort({ date: -1 }).limit(400);
  await attachShipments(orders);
  return orders.flatMap((order) =>
    (order.shipments || []).map((shipment) => ({
      orderId: order._id,
      date: order.date,
      orderStatus: order.status,
      customer: [order.address?.firstName, order.address?.lastName].filter(Boolean).join(" "),
      phone: order.address?.phone || "",
      city: order.address?.city || "",
      fulfillment: order.fulfillment,
      shipment,
    })),
  );
};

export const publicShipments = (order) =>
  (order.shipments || []).map((shipment) => {
    const row = typeof shipment.toObject === "function" ? shipment.toObject() : { ...shipment };
    delete row.sellerEmail;
    delete row.carrierError;
    return row;
  });
