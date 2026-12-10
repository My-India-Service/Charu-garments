import jwt from "jsonwebtoken";
import browseLeadModel from "../models/browseLeadModel.js";
import userModel from "../models/userModel.js";
import productModel from "../models/productModel.js";
import { applyOffers } from "../utils/offer.js";
import { sendMail } from "../utils/mail.js";
import leadDigestModel from "../models/leadDigestModel.js";

const istDate = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);

const dayBounds = (dateStr) => {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : istDate();
  const start = new Date(`${day}T00:00:00+05:30`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { day, start, end };
};

export const normalizePhone = (value) => {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length === 12) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : "";
};

const parseVariant = (key) => {
  const text = String(key || "");
  const split = text.indexOf("::");
  if (split === -1) return { color: "", size: text };
  return { color: text.slice(0, split), size: text.slice(split + 2) };
};

const cartLines = (cartData) => {
  const lines = [];
  if (!cartData || typeof cartData !== "object" || Array.isArray(cartData)) return lines;
  for (const [productId, sizes] of Object.entries(cartData)) {
    if (!/^[a-f\d]{24}$/i.test(productId) || !sizes || typeof sizes !== "object") continue;
    for (const [key, qty] of Object.entries(sizes)) {
      const quantity = Math.floor(Number(qty) || 0);
      if (quantity < 1 || quantity > 20) continue;
      const variant = parseVariant(key);
      lines.push({
        _id: productId,
        size: String(variant.size || "").slice(0, 40),
        color: String(variant.color || "").slice(0, 40),
        quantity,
      });
      if (lines.length >= 30) return lines;
    }
  }
  return lines;
};

const readUser = async (token) => {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded?.id) return null;
    return userModel.findById(decoded.id).select("name email phone cartData");
  } catch {
    return null;
  }
};

const snapshot = async (lines) => {
  if (!lines.length) return { items: [], itemCount: 0, subtotal: 0 };
  const ids = [...new Set(lines.map((line) => line._id))];
  const products = await productModel
    .find({ _id: { $in: ids } })
    .select("name")
    .lean();
  const names = new Map(products.map((product) => [String(product._id), product.name]));
  const known = lines.filter((line) => names.has(String(line._id)));
  const priced = await applyOffers(known);
  const items = priced.items.map((item) => ({
    productId: String(item._id),
    name: names.get(String(item._id)) || "Product",
    size: item.size || "",
    color: item.color || "",
    quantity: Number(item.quantity) || 0,
    lineTotal: Number(item.lineTotal) || 0,
  }));
  return {
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: priced.subtotal,
  };
};

const syncLead = async (req, res) => {
  try {
    const visitorId = String(req.body.visitorId || "").trim();
    if (!/^[a-zA-Z0-9-]{8,80}$/.test(visitorId)) {
      return res.json({ success: false, message: "Invalid visitor" });
    }

    const user = await readUser(req.headers.token);
    const phone = normalizePhone(req.body.phone) || normalizePhone(user?.phone);
    const name = String(req.body.name || user?.name || "")
      .trim()
      .slice(0, 80);
    // Logged-in carts live on the user. A page load can send an empty cart
    // before the saved cart arrives, and that was wiping this row.
    const source = user ? user.cartData : req.body.cartData;
    const cart = await snapshot(cartLines(source));
    const id = user ? `user:${user._id}` : visitorId;

    if ((user && !cart.itemCount) || (!cart.itemCount && !phone)) {
      await browseLeadModel.deleteOne({ visitorId: id });
      if (user && visitorId !== id) await browseLeadModel.deleteOne({ visitorId });
      return res.json({ success: true });
    }

    if (user && visitorId !== id) await browseLeadModel.deleteOne({ visitorId });

    const kind = !user ? (cart.itemCount ? "guest-cart" : "guest") : "cart";
    await browseLeadModel.findOneAndUpdate(
      { visitorId: id },
      {
        visitorId: id,
        userId: user ? String(user._id) : "",
        name,
        phone,
        email: user?.email || "",
        loggedIn: Boolean(user),
        kind,
        items: cart.items,
        itemCount: cart.itemCount,
        subtotal: cart.subtotal,
        lastSeenAt: new Date(),
      },
      { upsert: true, setDefaultsOnInsert: true },
    );

    res.json({ success: true });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const labelOf = (lead) => {
  if (lead.kind === "cart") return "Cart chhod kar gaye";
  if (lead.kind === "guest-cart") return "Bina login, cart chhoda";
  return "Bina login ke gaye";
};

const whatsappLink = (lead) => {
  if (!lead.phone) return "";
  const store = process.env.FRONTEND_URL || "https://charu-garments-store.onrender.com";
  const itemText = (lead.items || [])
    .map((item) => {
      const variant = [item.color, item.size].filter(Boolean).join(" / ");
      return `${item.name}${variant ? ` (${variant})` : ""} x${item.quantity}`;
    })
    .join(", ");
  const text = itemText
    ? `Namaste ${lead.name || ""}, aap Charu Garments par ${itemText} cart mein chhod kar chale gaye. Order complete karne ya aaj ka offer dekhne ke liye yahan aaiye: ${store}`
    : `Namaste ${lead.name || ""}, Charu Garments par aaj naye offers hain. Dekhne ke liye yahan aaiye: ${store}`;
  return `https://wa.me/91${lead.phone}?text=${encodeURIComponent(text.trim())}`;
};

const leadsForDay = async (dateStr, kind) => {
  const { day, start, end } = dayBounds(dateStr);
  const match = { lastSeenAt: { $gte: start, $lt: end } };
  if (kind === "guest") match.loggedIn = false;
  if (kind === "cart") match.itemCount = { $gt: 0 };
  const leads = await browseLeadModel.find(match).sort({ lastSeenAt: -1 }).lean();
  return {
    day,
    leads: leads.map((lead) => ({
      ...lead,
      label: labelOf(lead),
      whatsapp: whatsappLink(lead),
    })),
  };
};

const loggedInCarts = async () => {
  const users = await userModel.aggregate([
    {
      $addFields: {
        cartSize: {
          $size: {
            $objectToArray: {
              $cond: [{ $eq: [{ $type: "$cartData" }, "object"] }, "$cartData", {}],
            },
          },
        },
      },
    },
    { $match: { cartSize: { $gt: 0 } } },
    { $project: { name: 1, email: 1, phone: 1, cartData: 1, updatedAt: 1 } },
    { $limit: 300 },
  ]);

  const rows = [];
  for (const user of users) {
    const cart = await snapshot(cartLines(user.cartData));
    if (!cart.itemCount) continue;
    rows.push({
      _id: String(user._id),
      visitorId: `user:${user._id}`,
      userId: String(user._id),
      name: user.name || "",
      email: user.email || "",
      phone: normalizePhone(user.phone),
      loggedIn: true,
      kind: "cart",
      items: cart.items,
      itemCount: cart.itemCount,
      subtotal: cart.subtotal,
      lastSeenAt: user.updatedAt || null,
      label: "Logged in",
    });
  }
  return rows;
};

const guestCarts = async () => {
  const leads = await browseLeadModel
    .find({ itemCount: { $gt: 0 }, loggedIn: false })
    .sort({ lastSeenAt: -1 })
    .limit(300)
    .lean();
  return leads.map((lead) => ({ ...lead, label: "Guest" }));
};

const openCarts = async (kind) => {
  if (kind === "guest") return guestCarts();
  if (kind === "user") return loggedInCarts();
  const [users, guests] = await Promise.all([loggedInCarts(), guestCarts()]);
  return [...users, ...guests].sort(
    (a, b) => new Date(b.lastSeenAt || 0) - new Date(a.lastSeenAt || 0),
  );
};

const adminLeads = async (req, res) => {
  try {
    const kind = ["guest", "user"].includes(req.query.kind) ? req.query.kind : "all";
    const leads = await openCarts(kind);
    const pieces = leads.reduce((sum, lead) => sum + Number(lead.itemCount || 0), 0);
    res.json({
      success: true,
      summary: {
        carts: leads.length,
        loggedIn: leads.filter((lead) => lead.loggedIn).length,
        guests: leads.filter((lead) => !lead.loggedIn).length,
        pieces,
      },
      leads,
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

export const recoverBrowseLeads = async (userId) => {
  if (!userId) return;
  const user = await userModel.findById(userId).select("phone").lean();
  const phone = normalizePhone(user?.phone);
  const or = [{ userId: String(userId) }, { visitorId: `user:${userId}` }];
  if (phone) or.push({ phone });
  await browseLeadModel.deleteMany({ $or: or });
};

export const sendDailyLeadDigest = async () => {
  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  if (hour < 20) return;

  const day = istDate(now);
  const existing = await leadDigestModel.findOne({ day }).lean();
  if (existing) return;

  const { leads } = await leadsForDay(day, "all");
  if (!leads.length) return;

  const admin = String(process.env.ADMIN_EMAIL || "").trim();
  if (!admin) return;

  const rows = leads
    .map((lead) => {
      const items = (lead.items || [])
        .map((item) => `${item.name} x${item.quantity}`)
        .join(", ");
      return `<tr>
        <td style="padding:8px;border-bottom:1px solid #eee">${labelOf(lead)}</td>
        <td style="padding:8px;border-bottom:1px solid #eee">${lead.name || "—"}</td>
        <td style="padding:8px;border-bottom:1px solid #eee">${lead.phone || "Number nahi diya"}</td>
        <td style="padding:8px;border-bottom:1px solid #eee">${items || "—"}</td>
        <td style="padding:8px;border-bottom:1px solid #eee">${
          lead.phone
            ? `<a href="${whatsappLink(lead)}">WhatsApp</a>`
            : "—"
        }</td>
      </tr>`;
    })
    .join("");

  const result = await sendMail({
    to: admin,
    subject: `Charu Garments leads ${day}`,
    html: `<p>${leads.length} customers aaj bina order ke chale gaye.</p>
      <table style="border-collapse:collapse;width:100%;font-family:sans-serif;font-size:14px">
        <thead><tr>
          <th align="left">Type</th><th align="left">Name</th><th align="left">Phone</th><th align="left">Cart</th><th align="left"></th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>`,
    text: leads
      .map(
        (lead) =>
          `${labelOf(lead)} | ${lead.name || "-"} | ${lead.phone || "no phone"} | ${(lead.items || []).map((item) => item.name).join(", ")}`,
      )
      .join("\n"),
  });

  if (result.sent) await leadDigestModel.create({ day, sentAt: new Date() });
};

export { syncLead, adminLeads };
