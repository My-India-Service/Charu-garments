import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import Stripe from "stripe";
import Razorpay from "razorpay";
import crypto from "crypto";
import { reserveOrderStock, restoreOrderStock } from "../utils/stock.js";
import {
  applyWalletToOrder,
  creditWallet,
  refundableAmount,
  restoreWalletForOrder,
} from "../utils/wallet.js";
import returnRequestModel from "../models/returnRequestModel.js";
import { roundMoney } from "../utils/wallet.js";
import {
  consumeCoupon,
  quoteCoupon,
  releaseCoupon,
} from "../utils/coupon.js";
import { quoteDelivery } from "../utils/delivery.js";
import { queueMail } from "../utils/mail.js";
import {
  quoteAffiliate,
  quoteReferral,
  rememberReferrer,
  resolveReferralCode,
  settleDeliveredRewards,
} from "../utils/referral.js";
import {
  notifyOrderCancelled,
  notifyOrderParties,
  notifyOrderPlaced,
  notifyPaymentFailed,
  notifyRefunded,
  notifyStatusChanged,
} from "../utils/orderMail.js";
import { recoverBrowseLeads } from "./leadController.js";
import {
  applyBooking,
  attachShipments,
  bookShipment,
  bookStoreShipment,
  publicShipments,
  syncCharuShipment,
  trackingRows,
} from "../utils/shipping.js";
import { applyOffers } from "../utils/offer.js";

// Global variables
const currency = "inr";

const getStripe = () => {
  const key = String(process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key || key.startsWith("YOUR_")) {
    throw new Error("Stripe is not configured (STRIPE_SECRET_KEY)");
  }
  return new Stripe(key);
};

/** cPanel env pastes often wrap values in quotes or leave trailing spaces. */
const envCredential = (name) =>
  String(process.env[name] || "")
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .trim();

const getRazorpay = () => {
  const key_id = envCredential("RAZORPAY_KEY_ID");
  const key_secret = envCredential("RAZORPAY_KEY_SECRET");
  if (!key_id || !key_secret || key_id.startsWith("YOUR_") || key_secret.startsWith("YOUR_")) {
    throw new Error("Razorpay is not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)");
  }
  return new Razorpay({ key_id, key_secret });
};

/** Razorpay SDK often leaves `error.message` empty and puts text in `error.error`. */
const razorpayErrorMessage = (error) => {
  const raw = String(
    error?.error?.description ||
      error?.error?.reason ||
      error?.description ||
      error?.message ||
      "Razorpay order failed",
  ).trim() || "Razorpay order failed";

  if (/access denied/i.test(raw)) {
    return (
      "Razorpay Access Denied — live keys are blocked until the account is activated for Live mode. " +
      "Use a fresh Test Key Id + Secret (rzp_test_…) in SpidyHost env, or finish Razorpay Go Live."
    );
  }
  if (/authentication failed/i.test(raw)) {
    return (
      "Razorpay Authentication failed — Key Id and Key Secret do not match (or were regenerated). " +
      "Copy a fresh matching pair from Dashboard → Settings → API Keys into SpidyHost Node env and restart."
    );
  }
  return raw;
};

const safeReleaseHeldOrder = async (orderId) => {
  try {
    await releaseHeldOrder(await orderModel.findById(orderId));
  } catch (releaseError) {
    console.error("releaseHeldOrder failed", releaseError);
  }
};

// Generate 6-digit OTP
const generateOtp = () => {
  return crypto.randomInt(100000, 999999).toString();
};

const releaseHeldOrder = async (order) => {
  if (!order) return;
  if (order.stockAdjusted) {
    await restoreOrderStock(order.items, order._id);
  }
  await restoreWalletForOrder(order);
  if (order.couponCode) await releaseCoupon(order.couponCode);
  await orderModel.findByIdAndDelete(order._id);
};

const holdOrder = async (order, items, useWallet) => {
  const adjusted = await reserveOrderStock(items, order._id);
  if (adjusted) {
    order.stockAdjusted = true;
    await order.save();
  }
  const { payable } = await applyWalletToOrder({
    userId: order.userId,
    order,
    useWallet,
  });
  return payable;
};

const priceCheckout = async (
  items,
  couponCode,
  address = {},
  deliverySpeed = "standard",
  extras = {},
) => {
  const offered = await applyOffers(items);
  const subtotal = offered.subtotal;
  const quote = await quoteCoupon(couponCode, subtotal);
  if (!quote.ok) throw new Error(quote.message);

  const resolved = await resolveReferralCode(extras.userId, extras.referralCode);
  let referral = await quoteReferral({
    code: resolved.code,
    userId: extras.userId,
    subtotal,
  });
  if (!referral.ok) {
    if (resolved.typed) throw new Error(referral.message);
    referral = { discount: 0, code: "", referrerId: "", credit: 0 };
  }

  const pickup = extras.fulfillment === "pickup";
  const delivery = pickup
    ? { charge: 0, speed: "standard", fastExtra: 0 }
    : await quoteDelivery({
        subtotal,
        pincode: address?.zipcode,
        state: address?.state,
        speed: deliverySpeed,
      });
  const amount = roundMoney(
    Math.max(0, subtotal + delivery.charge - quote.discount - referral.discount),
  );
  const buyer = extras.userId
    ? await userModel.findById(extras.userId).select("email")
    : null;
  const affiliate = await quoteAffiliate({
    code: extras.affiliateCode,
    userEmail: buyer?.email,
    amount,
  });

  return {
    amount,
    couponDiscount: quote.discount,
    couponId: quote.id,
    couponCode: quote.code,
    deliveryCharge: delivery.charge,
    fastCharge: delivery.speed === "fast" ? delivery.fastExtra : 0,
    deliverySpeed: delivery.speed,
    fulfillment: pickup ? "pickup" : "delivery",
    referralCode: referral.code,
    referralDiscount: referral.discount,
    referrerId: referral.referrerId,
    referralCredit: referral.credit,
    affiliateCode: affiliate.code,
    affiliateId: affiliate.id,
    affiliateCommission: affiliate.commission,
    items: offered.items,
    offerDiscount: offered.offerDiscount,
  };
};

const rewardFields = (priced) => ({
  referralCode: priced.referralCode || "",
  referralDiscount: priced.referralDiscount || 0,
  referrerId: priced.referrerId || "",
  referralCredit: priced.referralCredit || 0,
  affiliateCode: priced.affiliateCode || "",
  affiliateId: priced.affiliateId || "",
  affiliateCommission: priced.affiliateCommission || 0,
  fulfillment: priced.fulfillment === "pickup" ? "pickup" : "delivery",
});

const attachCoupon = async (order, priced) => {
  order.couponDiscount = priced.couponDiscount;
  if (!priced.couponId) {
    await order.save();
    return;
  }
  const consumed = await consumeCoupon(priced.couponId);
  if (!consumed) throw new Error("Coupon is no longer available");
  order.couponCode = priced.couponCode;
  try {
    await order.save();
  } catch (error) {
    await releaseCoupon(priced.couponCode);
    order.couponCode = "";
    throw error;
  }
};

// Placing orders using COD Method
const placeOrder = async (req, res) => {
  try {
    const { items, address, useWallet, couponCode, deliverySpeed, referralCode, affiliateCode, fulfillment } = req.body;
    const userId = String(req.userId || "").trim();
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Not Authorized Login Again",
      });
    }
    const priced = await priceCheckout(items, couponCode, address, deliverySpeed, {
      userId,
      referralCode,
      affiliateCode,
      fulfillment,
    });

    const orderData = {
      userId,
      items: priced.items,
      address,
      amount: priced.amount,
      couponDiscount: priced.couponDiscount,
      deliveryCharge: priced.deliveryCharge,
      deliverySpeed: priced.deliverySpeed,
      fastCharge: priced.fastCharge,
      ...rewardFields(priced),
      paymentMethod: "COD",
      payment: false,
      date: Date.now(),
      status: "Order Placed",
      statusHistory: [{ status: "Order Placed", date: Date.now() }],
    };

    const newOrder = new orderModel(orderData);
    await newOrder.save();

    try {
      await attachCoupon(newOrder, priced);
      await holdOrder(newOrder, priced.items, useWallet);
    } catch (stockError) {
      await releaseHeldOrder(await orderModel.findById(newOrder._id));
      throw stockError;
    }

    await userModel.findByIdAndUpdate(userId, { cartData: {} });
    await recoverBrowseLeads(userId);
    await rememberReferrer(userId, priced.referrerId);
    queueMail(async () => {
      await attachShipments([newOrder]);
      await notifyOrderPlaced(newOrder);
      await notifyOrderParties(newOrder);
    });

    res.json({
      success: true,
      message: "Order Placed",
      orderId: newOrder._id,
    });
  } catch (error) {
    console.error(error);
    res.json({
      success: false,
      message: error.message,
    });
  }
};

// Placing orders using Stripe Method
const placeOrderStripe = async (req, res) => {
  try {
    const { items, address, useWallet, couponCode, deliverySpeed, referralCode, affiliateCode, fulfillment } = req.body;
    const userId = String(req.userId || "").trim();
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Not Authorized Login Again",
      });
    }
    const { origin } = req.headers;
    const priced = await priceCheckout(items, couponCode, address, deliverySpeed, {
      userId,
      referralCode,
      affiliateCode,
      fulfillment,
    });

    const orderData = {
      userId,
      items: priced.items,
      address,
      amount: priced.amount,
      couponDiscount: priced.couponDiscount,
      deliveryCharge: priced.deliveryCharge,
      deliverySpeed: priced.deliverySpeed,
      fastCharge: priced.fastCharge,
      ...rewardFields(priced),
      paymentMethod: "Stripe",
      payment: false,
      date: Date.now(),
      status: "Order Placed",
      statusHistory: [{ status: "Order Placed", date: Date.now() }],
    };

    const newOrder = new orderModel(orderData);
    await newOrder.save();

    let payable = priced.amount;
    try {
      await attachCoupon(newOrder, priced);
      payable = await holdOrder(newOrder, priced.items, useWallet);
    } catch (stockError) {
      await releaseHeldOrder(await orderModel.findById(newOrder._id));
      throw stockError;
    }

    if (payable === 0) {
      await userModel.findByIdAndUpdate(userId, { cartData: {} });
      await recoverBrowseLeads(userId);
      await rememberReferrer(userId, priced.referrerId);
      queueMail(async () => {
      await attachShipments([newOrder]);
      await notifyOrderPlaced(newOrder);
      await notifyOrderParties(newOrder);
    });
      return res.json({ success: true, paidByWallet: true });
    }

    const line_items =
      newOrder.walletUsed > 0 || newOrder.couponDiscount > 0 || priced.offerDiscount > 0
        ? [
            {
              price_data: {
                currency: currency,
                product_data: { name: "Order after wallet balance" },
                unit_amount: Math.round(payable * 100),
              },
              quantity: 1,
            },
          ]
        : [
            ...priced.items.map((item) => ({
              price_data: {
                currency: currency,
                product_data: { name: item.name },
                unit_amount: item.price * 100,
              },
              quantity: item.quantity,
            })),
            ...(newOrder.deliveryCharge > 0
              ? [
                  {
                    price_data: {
                      currency: currency,
                      product_data: { name: "Delivery Charges" },
                      unit_amount: Math.round(newOrder.deliveryCharge * 100),
                    },
                    quantity: 1,
                  },
                ]
              : []),
          ];

    let session;
    try {
      session = await getStripe().checkout.sessions.create({
        success_url: `${origin}/verify?success=true&orderId=${newOrder._id}`,
        cancel_url: `${origin}/verify?success=false&orderId=${newOrder._id}`,
        line_items,
        mode: "payment",
      });
    } catch (gatewayError) {
      await releaseHeldOrder(await orderModel.findById(newOrder._id));
      throw gatewayError;
    }

    res.json({
      success: true,
      session_url: session.url,
    });
  } catch (error) {
    console.error(error);
    res.json({
      success: false,
      message: error.message,
    });
  }
};

// Verify Stripe Payment
const verifyStripe = async (req, res) => {
  try {
    const { orderId, success } = req.body;
    const userId = req.userId;

    if (success === "true") {
      const paidOrder = await orderModel.findByIdAndUpdate(
        orderId,
        {
          payment: true,
          status: "Order Placed",
        },
        { new: true },
      );

      await userModel.findByIdAndUpdate(userId, { cartData: {} });
      await recoverBrowseLeads(userId);
      if (paidOrder) {
        await rememberReferrer(userId, paidOrder.referrerId);
        queueMail(async () => {
          await attachShipments([paidOrder]);
          await notifyOrderPlaced(paidOrder);
          await notifyOrderParties(paidOrder);
        });
      }

      res.json({ success: true });
    } else {
      const order = await orderModel.findById(orderId);
      if (order) {
        const snapshot = order.toObject();
        queueMail(() => notifyPaymentFailed(snapshot));
        await releaseHeldOrder(order);
      }
      res.json({ success: false });
    }
  } catch (error) {
    console.error(error);
    res.json({
      success: false,
      message: error.message,
    });
  }
};

// Placing Orders using Razorpay Method
const placeOrderRazorpay = async (req, res) => {
  try {
    const { items, address, useWallet, couponCode, deliverySpeed, referralCode, affiliateCode, fulfillment } = req.body;
    const userId = String(req.userId || "").trim();
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Not Authorized Login Again",
      });
    }
    const priced = await priceCheckout(items, couponCode, address, deliverySpeed, {
      userId,
      referralCode,
      affiliateCode,
      fulfillment,
    });

    const orderData = {
      userId,
      items: priced.items,
      address,
      amount: priced.amount,
      couponDiscount: priced.couponDiscount,
      deliveryCharge: priced.deliveryCharge,
      deliverySpeed: priced.deliverySpeed,
      fastCharge: priced.fastCharge,
      ...rewardFields(priced),
      paymentMethod: "Razorpay",
      payment: false,
      date: Date.now(),
      status: "Order Placed",
      statusHistory: [{ status: "Order Placed", date: Date.now() }],
    };

    const newOrder = new orderModel(orderData);
    await newOrder.save();

    let payable = priced.amount;
    try {
      await attachCoupon(newOrder, priced);
      payable = await holdOrder(newOrder, priced.items, useWallet);
    } catch (stockError) {
      await safeReleaseHeldOrder(newOrder._id);
      throw stockError;
    }

    if (payable === 0) {
      await userModel.findByIdAndUpdate(userId, { cartData: {} });
      await recoverBrowseLeads(userId);
      await rememberReferrer(userId, priced.referrerId);
      queueMail(async () => {
      await attachShipments([newOrder]);
      await notifyOrderPlaced(newOrder);
      await notifyOrderParties(newOrder);
    });
      return res.json({ success: true, paidByWallet: true });
    }

    const amountPaise = Math.round(payable * 100);
    if (amountPaise < 100) {
      await safeReleaseHeldOrder(newOrder._id);
      return res.status(400).json({
        success: false,
        message: useWallet
          ? "After wallet, the remaining amount is under ₹1. Pay fully by wallet, turn wallet off, or leave at least ₹1 for Razorpay."
          : "Order amount must be at least ₹1.00 (100 paise)",
      });
    }

    const options = {
      amount: amountPaise,
      currency: currency.toUpperCase(),
      receipt: newOrder._id.toString(),
    };

    let order;
    try {
      order = await getRazorpay().orders.create(options);
    } catch (gatewayError) {
      console.error("Razorpay orders.create failed", {
        statusCode: gatewayError?.statusCode,
        error: gatewayError?.error,
      });
      await safeReleaseHeldOrder(newOrder._id);
      throw gatewayError;
    }

    res.json({
      success: true,
      order,
    });
  } catch (error) {
    console.error(error);
    const message = razorpayErrorMessage(error);
    // Gateway/key failures must not be 401 — store client treats 401 as customer logout.
    const status =
      /not configured|authentication|unauthorized|invalid key|access denied/i.test(
        message,
      )
        ? 502
        : /not authorized|login again/i.test(message)
          ? 401
          : 500;
    res.status(status).json({
      success: false,
      message,
    });
  }
};

const verifyRazorpay = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body;
    const userId = req.userId;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Missing razorpay_order_id, razorpay_payment_id, or razorpay_signature",
      });
    }

    const secret = envCredential("RAZORPAY_KEY_SECRET");
    if (!secret) {
      return res.status(502).json({
        success: false,
        message: "Razorpay is not configured (RAZORPAY_KEY_SECRET)",
      });
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const expectedBuf = Buffer.from(expected, "utf8");
    const actualBuf = Buffer.from(String(razorpay_signature), "utf8");
    const signatureOk =
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!signatureOk) {
      return res.status(400).json({
        success: false,
        message: "Payment signature verification failed",
      });
    }

    const orderInfo = await getRazorpay().orders.fetch(razorpay_order_id);
    const paidOrder = await orderModel.findByIdAndUpdate(
      orderInfo.receipt,
      {
        payment: true,
        status: "Order Placed",
      },
      { new: true },
    );

    if (!paidOrder) {
      return res.status(400).json({
        success: false,
        message: "Order not found for this payment",
      });
    }

    await userModel.findByIdAndUpdate(userId, { cartData: {} });
    await recoverBrowseLeads(userId);
    await rememberReferrer(userId, paidOrder.referrerId);
    queueMail(async () => {
      await attachShipments([paidOrder]);
      await notifyOrderPlaced(paidOrder);
      await notifyOrderParties(paidOrder);
    });

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// All Orders for Admin
const allOrders = async (req, res) => {
  try {
    const orders = await orderModel.find({}).sort({ date: -1 });
    await attachShipments(orders);
    res.json({ success: true, orders });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

// User Orders
const userOrders = async (req, res) => {
  try {
    const userId = req.userId;
    let orders = await orderModel.find({ userId }).sort({ date: -1 });

    const oneDay = 24 * 60 * 60 * 1000;

    for (const order of orders) {
      if (
        order.status === "Cancelled" &&
        order.paymentMethod !== "COD" &&
        order.refundStatus === "Refund Processing" &&
        order.cancelledAt &&
        Date.now() - order.cancelledAt >= oneDay
      ) {
        order.refundStatus = "Refunded";
        order.refundDate = Date.now();
        await order.save();
      }
    }

    // Return fresh data
    orders = await orderModel.find({ userId }).sort({ date: -1 });
    await attachShipments(orders);
    const requests = await returnRequestModel
      .find({ userId: String(userId) })
      .sort({ date: -1 });
    const latestRequest = {};
    requests.forEach((request) => {
      if (!latestRequest[request.orderId]) latestRequest[request.orderId] = request;
    });

    res.json({
      success: true,
      orders: orders.map((order) => ({
        ...order.toObject(),
        shipments: publicShipments(order),
        returnRequest: latestRequest[String(order._id)] || null,
      })),
    });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

// Cancel Order
const cancelOrder = async (req, res) => {
  try {
    const { orderId } = req.body;
    const userId = req.userId;

    const order = await orderModel.findById(orderId);

    if (!order) return res.json({ success: false, message: "Order not found" });
    if (order.userId.toString() !== userId)
      return res.json({ success: false, message: "Unauthorized" });

    if (!["Order Placed", "Packing"].includes(order.status)) {
      return res.json({
        success: false,
        message: "Order cannot be cancelled at this stage",
      });
    }

    const cancelledAt = Date.now();

    if (order.stockAdjusted) {
      await restoreOrderStock(order.items, order._id);
    }

    await attachShipments([order]);
    order.status = "Cancelled";
    order.cancelledAt = cancelledAt;
    order.stockAdjusted = false;
    order.statusHistory.push({ status: "Cancelled", date: cancelledAt });
    if (order.paymentMethod !== "COD") order.refundStatus = "Refund Processing";
    syncCharuShipment(order, "Cancelled", "Order cancelled");
    await order.save();
    queueMail(() => notifyOrderCancelled(order));

    res.json({ success: true, message: "Order cancelled successfully" });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

// Update Order Status (Admin / Delivery)
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res
        .status(400)
        .json({ success: false, message: "Status is required" });
    }

    if (status === "Delivered") {
      return res.status(400).json({
        success: false,
        message: "Use OTP verification to mark as Delivered",
      });
    }

    const order = await orderModel.findById(id);
    if (!order) {
      return res
        .status(404)
        .json({ success: false, message: "Order not found" });
    }

    const previousStatus = order.status;

    if (
      status === "Cancelled" &&
      order.status !== "Cancelled" &&
      order.stockAdjusted
    ) {
      await restoreOrderStock(order.items, order._id);
      order.stockAdjusted = false;
    }

    await attachShipments([order]);
    order.status = status;
    order.statusHistory.push({ status, date: Date.now() });
    syncCharuShipment(order, status, "Updated by Charu Store");
    if (status === "Ready to Dispatch") {
      const charuShipment = (order.shipments || []).find(
        (shipment) => !shipment.sellerId && shipment.shippingMode === "charustore" && !shipment.awb,
      );
      if (
        charuShipment &&
        charuShipment.dispatchMode !== "fleet" &&
        charuShipment.carrier !== "charu_fleet"
      ) {
        applyBooking(charuShipment, await bookShipment(order, charuShipment));
      }
    }

    // Generate OTP only when moving to "Out for delivery"
    if (status === "Out for delivery" && !order.deliveryOtp) {
      order.deliveryOtp = generateOtp();
      order.otpVerified = false;
    }

    await order.save();

    if (previousStatus !== order.status) {
      queueMail(() => notifyStatusChanged(order));
    }

    res.json({
      success: true,
      message: "Status updated successfully",
      order,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Verify Delivery OTP
const verifyDeliveryOtp = async (req, res) => {
  try {
    const { id } = req.params;
    const { otp } = req.body;

    if (!otp) {
      return res
        .status(400)
        .json({ success: false, message: "OTP is required" });
    }

    const order = await orderModel.findById(id);
    if (!order) {
      return res
        .status(404)
        .json({ success: false, message: "Order not found" });
    }

    if (order.status !== "Out for delivery") {
      return res.status(400).json({
        success: false,
        message: "Order is not out for delivery",
      });
    }

    if (order.otpVerified) {
      return res
        .status(400)
        .json({ success: false, message: "OTP already verified" });
    }

    const isMatch = crypto.timingSafeEqual(
      Buffer.from(order.deliveryOtp.padEnd(6, " ")),
      Buffer.from(String(otp).trim().padEnd(6, " ")),
    );

    if (!isMatch) {
      return res.status(400).json({ success: false, message: "Invalid OTP" });
    }

    await attachShipments([order]);
    order.status = "Delivered";
    order.otpVerified = true;
    order.statusHistory.push({ status: "Delivered", date: Date.now() });
    for (const shipment of order.shipments || []) {
      if (shipment.status === "Delivered") continue;
      shipment.status = "Delivered";
      shipment.history = shipment.history || [];
      shipment.history.push({
        status: "Delivered",
        date: Date.now(),
        note: "Delivery confirmed",
      });
    }

    await order.save();
    try {
      await settleDeliveredRewards(order);
    } catch (rewardError) {
      console.error("Reward failed:", rewardError.message);
    }
    queueMail(() => notifyStatusChanged(order));

    res.json({
      success: true,
      message: "Order delivered successfully",
      order,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Process Refund (Admin)
const processRefund = async (req, res) => {
  try {
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: "Order ID is required",
      });
    }

    const order = await orderModel.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (order.refundStatus === "Refunded") {
      return res.status(400).json({
        success: false,
        message: "Refund already processed",
      });
    }

    const amount = refundableAmount(order, "refund");
    if (amount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Nothing to refund on this order",
      });
    }

    await creditWallet({
      userId: order.userId,
      amount,
      source: "refund",
      orderId: order._id,
      note: "Refund added to wallet",
    });

    order.refundStatus = "Refunded";
    order.refundDate = Date.now();
    order.refundAmount = amount;
    await order.save();
    queueMail(() => notifyRefunded(order));

    await returnRequestModel.updateMany(
      { orderId: String(order._id), status: { $in: ["Requested", "Approved"] } },
      { status: "Refunded", resolvedAt: Date.now() },
    );

    res.json({
      success: true,
      message: "Refund processed successfully",
      order,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const listTracking = async (req, res) => {
  try {
    const rows = await trackingRows();
    res.json({ success: true, rows });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

const bookCourier = async (req, res) => {
  try {
    const result = await bookStoreShipment(req.body.orderId, req.body.sellerId || "");
    if (result.error) return res.json({ success: false, message: result.error });
    if (!result.booking?.booked) {
      return res.json({
        success: false,
        message: result.booking?.error || "Courier booking is pending",
        shipment: result.shipment,
      });
    }
    res.json({
      success: true,
      message: result.shipment.awb
        ? `Booked. AWB ${result.shipment.awb}`
        : "Shipment created. AWB is not assigned yet.",
      shipment: result.shipment,
    });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

export {
  placeOrder,
  placeOrderStripe,
  placeOrderRazorpay,
  allOrders,
  userOrders,
  cancelOrder,
  verifyStripe,
  verifyRazorpay,
  updateOrderStatus,
  verifyDeliveryOtp,
  processRefund,
  listTracking,
  bookCourier,
};
