import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import productModel from "../models/productModel.js";
import returnRequestModel from "../models/returnRequestModel.js";
import browseLeadModel from "../models/browseLeadModel.js";

const DAY = 24 * 60 * 60 * 1000;

const STATUSES = [
  "Order Placed",
  "Packing",
  "Ready to Dispatch",
  "Shipped",
  "Out for delivery",
  "Delivered",
  "Cancelled",
];

const istDay = (ms) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(ms));

const istStart = (day) => new Date(`${day}T00:00:00+05:30`).getTime();

const money = (value) => Math.round(Number(value) || 0);

const cartPieces = (cartData) => {
  if (!cartData || typeof cartData !== "object" || Array.isArray(cartData)) return 0;
  let total = 0;
  for (const sizes of Object.values(cartData)) {
    if (!sizes || typeof sizes !== "object") continue;
    for (const qty of Object.values(sizes)) {
      const count = Math.floor(Number(qty) || 0);
      if (count > 0) total += count;
    }
  }
  return total;
};

const stockFlags = (product) => {
  const rows = product.stock || [];
  if (!rows.length) return { low: false, out: false };
  const threshold = product.lowStockThreshold ?? 5;
  const out = rows.every((row) => Number(row.quantity) === 0);
  const low =
    !out &&
    rows.some(
      (row) =>
        Number(row.quantity) === 0 ||
        (Number(row.quantity) > 0 && Number(row.quantity) <= threshold),
    );
  return { low, out };
};

const adminDashboard = async (req, res) => {
  try {
    const now = Date.now();
    const todayStart = istStart(istDay(now));
    const weekStart = todayStart - 6 * DAY;
    const monthStart = todayStart - 29 * DAY;

    const [orders, users, products, pendingReturns, guestCarts] = await Promise.all([
      orderModel
        .find({})
        .select("amount status date paymentMethod address items")
        .lean(),
      userModel.find({}).select("cartData lastLoginAt").lean(),
      productModel.find({}).select("name stock lowStockThreshold active listingStatus").lean(),
      returnRequestModel.countDocuments({ status: "Requested" }),
      browseLeadModel.countDocuments({ loggedIn: false, itemCount: { $gt: 0 } }),
    ]);

    const bucket = () => ({ revenue: 0, orders: 0 });
    const sales = { today: bucket(), week: bucket(), month: bucket(), all: bucket() };
    const statusCounts = Object.fromEntries(STATUSES.map((status) => [status, 0]));
    const payments = new Map();
    const productSales = new Map();
    const days = Array.from({ length: 7 }, (_, index) => {
      const ms = todayStart - (6 - index) * DAY;
      return {
        key: istDay(ms),
        label: new Date(ms).toLocaleDateString("en-IN", {
          weekday: "short",
          timeZone: "Asia/Kolkata",
        }),
        revenue: 0,
        orders: 0,
      };
    });
    const dayIndex = new Map(days.map((day, index) => [day.key, index]));

    let openOrders = 0;
    for (const order of orders) {
      const status = order.status || "Order Placed";
      if (statusCounts[status] != null) statusCounts[status] += 1;
      if (status !== "Delivered" && status !== "Cancelled") openOrders += 1;

      const amount = money(order.amount);
      const when = Number(order.date) || 0;
      const paid = status !== "Cancelled";
      if (paid) {
        sales.all.revenue += amount;
        sales.all.orders += 1;
        if (when >= monthStart) {
          sales.month.revenue += amount;
          sales.month.orders += 1;
        }
        if (when >= weekStart) {
          sales.week.revenue += amount;
          sales.week.orders += 1;
        }
        if (when >= todayStart) {
          sales.today.revenue += amount;
          sales.today.orders += 1;
        }
        const slot = dayIndex.get(istDay(when));
        if (slot != null) {
          days[slot].revenue += amount;
          days[slot].orders += 1;
        }
        for (const item of order.items || []) {
          const name = String(item.name || "Product").trim() || "Product";
          const quantity = Math.max(0, Number(item.quantity) || 0);
          const line = money(item.lineTotal != null ? item.lineTotal : Number(item.price || 0) * quantity);
          const row = productSales.get(name) || { name, quantity: 0, revenue: 0 };
          row.quantity += quantity;
          row.revenue += line;
          productSales.set(name, row);
        }
      }

      const method = String(order.paymentMethod || "Other");
      const pay = payments.get(method) || { method, count: 0, revenue: 0 };
      pay.count += 1;
      if (paid) pay.revenue += amount;
      payments.set(method, pay);
    }

    let openCarts = 0;
    let sittingPieces = 0;
    let loggedIn30d = 0;
    const loginCutoff = now - 30 * DAY;
    for (const user of users) {
      const pieces = cartPieces(user.cartData);
      if (pieces > 0) {
        openCarts += 1;
        sittingPieces += pieces;
      }
      if (Number(user.lastLoginAt || 0) >= loginCutoff) loggedIn30d += 1;
    }

    let lowStock = 0;
    let outOfStock = 0;
    let liveProducts = 0;
    for (const product of products) {
      if (product.active !== false && product.listingStatus !== "rejected") liveProducts += 1;
      const flags = stockFlags(product);
      if (flags.out) outOfStock += 1;
      else if (flags.low) lowStock += 1;
    }

    const recent = [...orders]
      .sort((a, b) => Number(b.date || 0) - Number(a.date || 0))
      .slice(0, 8)
      .map((order) => ({
        id: String(order._id),
        name: [order.address?.firstName, order.address?.lastName].filter(Boolean).join(" ") || "Customer",
        amount: money(order.amount),
        status: order.status || "Order Placed",
        date: Number(order.date) || 0,
        method: order.paymentMethod || "",
      }));

    res.json({
      success: true,
      dashboard: {
        sales,
        openOrders,
        customers: users.length,
        loggedIn30d,
        openCarts,
        guestCarts,
        sittingPieces,
        lowStock,
        outOfStock,
        liveProducts,
        pendingReturns,
        days,
        statuses: STATUSES.map((status) => ({ status, count: statusCounts[status] })),
        payments: [...payments.values()].sort((a, b) => b.count - a.count),
        recent,
        topProducts: [...productSales.values()]
          .sort((a, b) => b.quantity - a.quantity)
          .slice(0, 6),
      },
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

export { adminDashboard };
