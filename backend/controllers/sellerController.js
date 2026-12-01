import userModel from "../models/userModel.js";
import productModel from "../models/productModel.js";
import orderModel from "../models/orderModel.js";
import { clearStoreProductCache } from "./productController.js";
import { getDeliverySettings } from "../utils/delivery.js";
import { queueMail } from "../utils/mail.js";
import { notifyShipmentUpdate } from "../utils/orderMail.js";
import {
  activeCarrier,
  attachShipments,
  updateSellerShipment,
} from "../utils/shipping.js";

const shopView = (user, carrier) => ({
  sellerStatus: user.sellerStatus || "none",
  shopName: user.shopName || "",
  shopPhone: user.shopPhone || "",
  shippingMode: user.shippingMode === "own" ? "own" : "charustore",
  ownCourierName: user.ownCourierName || "",
  pickupPhone: user.pickupPhone || "",
  pickupStreet: user.pickupStreet || "",
  pickupCity: user.pickupCity || "",
  pickupState: user.pickupState || "",
  pickupPincode: user.pickupPincode || "",
  platformCarrier: ["nimbuspost", "ithink", "shiprocket"].includes(carrier) ? carrier : "shiprocket",
});

const shopPayload = async (user) => {
  const settings = await getDeliverySettings();
  return shopView(user, activeCarrier(settings));
};

const applySeller = async (req, res) => {
  try {
    const user = await userModel.findById(req.userId);
    if (!user) return res.json({ success: false, message: "User not found" });
    if (user.sellerStatus === "blocked") {
      return res.json({ success: false, message: "This shop is blocked" });
    }
    if (user.sellerStatus === "approved") {
      return res.json({ success: true, message: "Shop already approved", shop: await shopPayload(user) });
    }
    if (user.sellerStatus === "pending") {
      return res.json({ success: true, message: "Application already sent", shop: await shopPayload(user) });
    }

    const shopName = String(req.body.shopName || "").trim();
    const shopPhone = String(req.body.shopPhone || "").replace(/\D/g, "");
    if (shopName.length < 2) {
      return res.json({ success: false, message: "Enter your shop name" });
    }
    if (shopPhone.length !== 10) {
      return res.json({ success: false, message: "Enter a valid 10-digit phone number" });
    }

    user.shopName = shopName;
    user.shopPhone = shopPhone;
    user.sellerStatus = "pending";
    await user.save();
    res.json({ success: true, message: "Application sent. Charu will review your shop.", shop: await shopPayload(user) });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const sellerMe = async (req, res) => {
  try {
    const user = await userModel.findById(req.userId);
    if (!user) return res.json({ success: false, message: "User not found" });
    res.json({ success: true, shop: await shopPayload(user) });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

const updateShop = async (req, res) => {
  try {
    const user = req.seller;
    const shopName = String(req.body.shopName || "").trim();
    const shopPhone = String(req.body.shopPhone || "").replace(/\D/g, "");
    if (shopName.length < 2) {
      return res.json({ success: false, message: "Enter your shop name" });
    }
    if (shopPhone.length !== 10) {
      return res.json({ success: false, message: "Enter a valid 10-digit phone number" });
    }

    user.shopName = shopName;
    user.shopPhone = shopPhone;
    await user.save();

    await productModel.updateMany(
      { sellerId: String(user._id) },
      { sellerName: shopName },
    );
    clearStoreProductCache();

    res.json({
      success: true,
      message: "Shop details updated",
      shop: await shopPayload(user),
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const updateShipping = async (req, res) => {
  try {
    const user = req.seller;
    const mode = req.body.shippingMode === "own" ? "own" : "charustore";
    const ownCourierName = String(req.body.ownCourierName || "").trim();
    const pickupPhone = String(req.body.pickupPhone || "").replace(/\D/g, "").slice(0, 10);
    const pickupStreet = String(req.body.pickupStreet || "").trim();
    const pickupCity = String(req.body.pickupCity || "").trim();
    const pickupState = String(req.body.pickupState || "").trim();
    const pickupPincode = String(req.body.pickupPincode || "").replace(/\D/g, "").slice(0, 6);

    if (mode === "own" && ownCourierName.length < 2) {
      return res.json({ success: false, message: "Enter your courier name" });
    }
    if (mode === "charustore") {
      if (pickupPhone.length !== 10 || pickupPincode.length !== 6 || !pickupStreet || !pickupCity || !pickupState) {
        return res.json({
          success: false,
          message: "Add the pickup address Charu Store's courier should collect from",
        });
      }
    }

    user.shippingMode = mode;
    user.ownCourierName = ownCourierName;
    user.pickupPhone = pickupPhone;
    user.pickupStreet = pickupStreet;
    user.pickupCity = pickupCity;
    user.pickupState = pickupState;
    user.pickupPincode = pickupPincode;
    await user.save();
    res.json({
      success: true,
      message: mode === "own" ? "Your store will use its own courier" : "Your store will use Charu Store shipping",
      shop: await shopPayload(user),
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const sellerProducts = async (req, res) => {
  try {
    const products = await productModel
      .find({ sellerId: String(req.userId) })
      .sort({ date: -1 });
    res.json({ success: true, products });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

const ownSellerProduct = async (req, productId) => {
  const product = await productModel.findById(productId);
  if (!product) return { error: "Product not found" };
  if (String(product.sellerId || "") !== String(req.seller._id)) {
    return { error: "You can only manage your own products" };
  }
  return { product };
};

const removeSellerProduct = async (req, res) => {
  try {
    const { product, error } = await ownSellerProduct(req, req.body.id);
    if (error) return res.json({ success: false, message: error });

    await productModel.findByIdAndDelete(product._id);
    clearStoreProductCache();
    res.json({ success: true, message: "Product removed from your shop" });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const setSellerProductActive = async (req, res) => {
  try {
    const { product, error } = await ownSellerProduct(req, req.body.id);
    if (error) return res.json({ success: false, message: error });

    const wantActive = req.body.active === true || req.body.active === "true";
    if (wantActive && product.listingStatus !== "live") {
      return res.json({
        success: false,
        message: "Only approved live products can be shown again",
      });
    }

    product.active = wantActive;
    await product.save();
    clearStoreProductCache();
    res.json({
      success: true,
      message: product.active ? "Product is visible in your shop" : "Product hidden from store",
      product,
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const sellerOrders = async (req, res) => {
  try {
    const sellerId = String(req.userId);
    const orders = await orderModel.find({ "items.sellerId": sellerId }).sort({ date: -1 });
    await attachShipments(orders);
    res.json({
      success: true,
      orders: orders.map((order) => ({
        _id: order._id,
        status: order.status,
        date: order.date,
        fulfillment: order.fulfillment,
        address: order.address,
        items: (order.items || []).filter((item) => String(item.sellerId || "") === sellerId),
        shipment:
          (order.shipments || []).find((row) => String(row.sellerId) === sellerId) || null,
      })),
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

const updateShipmentStatus = async (req, res) => {
  try {
    const result = await updateSellerShipment({
      seller: req.seller,
      orderId: req.body.orderId,
      status: req.body.status,
      courierName: req.body.courierName,
      trackingId: req.body.trackingId,
      trackingUrl: req.body.trackingUrl,
    });
    if (result.error) return res.json({ success: false, message: result.error });
    queueMail(() => notifyShipmentUpdate(result.order, result.shipment));
    const booked = Boolean(result.booking?.booked && result.shipment.awb);
    const pending = result.booking && !result.booking.booked ? result.booking.error : "";
    res.json({
      success: true,
      message: pending
        ? `${result.shipment.status}. ${pending}`
        : booked
          ? `${result.shipment.status}. AWB ${result.shipment.awb}`
          : `${result.shipment.sellerName} is now ${result.shipment.status}`,
      shipment: result.shipment,
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const adminSellers = async (req, res) => {
  try {
    const sellers = await userModel
      .find({ sellerStatus: { $ne: "none" } })
      .select("name email shopName shopPhone sellerStatus shippingMode ownCourierName")
      .sort({ _id: -1 });
    const products = await productModel
      .find({ sellerId: { $ne: "" }, listingStatus: { $in: ["pending", "rejected", "live"] } })
      .select("name price image sellerId sellerName listingStatus active category date")
      .sort({ date: -1 });
    res.json({ success: true, sellers, products });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

const setSellerStatus = async (req, res) => {
  try {
    const status = ["approved", "blocked", "pending"].includes(req.body.sellerStatus)
      ? req.body.sellerStatus
      : "";
    if (!status) return res.json({ success: false, message: "Choose a valid status" });
    const user = await userModel.findById(req.body.userId);
    if (!user || user.sellerStatus === "none") {
      return res.json({ success: false, message: "Seller not found" });
    }
    user.sellerStatus = status;
    await user.save();
    if (status !== "approved") {
      await productModel.updateMany(
        { sellerId: String(user._id) },
        { active: false },
      );
      clearStoreProductCache();
    }
    res.json({ success: true, message: `Shop ${status}` });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

const reviewSellerProduct = async (req, res) => {
  try {
    const product = await productModel.findById(req.body.productId);
    if (!product || !product.sellerId) {
      return res.json({ success: false, message: "Seller product not found" });
    }
    const seller = await userModel.findById(product.sellerId).select("sellerStatus");
    if (req.body.action === "approve") {
      if (seller?.sellerStatus !== "approved") {
        return res.json({ success: false, message: "Approve the shop first" });
      }
      product.listingStatus = "live";
      product.active = true;
    } else if (req.body.action === "reject") {
      product.listingStatus = "rejected";
      product.active = false;
    } else {
      return res.json({ success: false, message: "Choose approve or reject" });
    }
    await product.save();
    clearStoreProductCache();
    res.json({
      success: true,
      message: product.listingStatus === "live" ? "Product is live" : "Product rejected",
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

export {
  applySeller,
  sellerMe,
  updateShop,
  updateShipping,
  updateShipmentStatus,
  sellerProducts,
  sellerOrders,
  removeSellerProduct,
  setSellerProductActive,
  adminSellers,
  setSellerStatus,
  reviewSellerProduct,
};
