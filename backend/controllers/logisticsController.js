import crypto from "crypto";
import orderModel from "../models/orderModel.js";
import riderModel from "../models/riderModel.js";
import { queueMail } from "../utils/mail.js";
import { notifyStatusChanged } from "../utils/orderMail.js";
import { settleDeliveredRewards } from "../utils/referral.js";
import { getDeliverySettings } from "../utils/delivery.js";
import {
  activeCarrier,
  applyBooking,
  attachShipments,
  bookShipment,
  carrierName,
  findShipment,
  isFleetShipment,
  pushShipmentStatus,
  syncOrderFromShipments,
} from "../utils/shipping.js";

const locked = ["Shipped", "Out for delivery", "Delivered", "Cancelled"];

const loadShipment = async (orderId, sellerId) => {
  const order = await orderModel.findById(orderId);
  if (!order) return { error: "Order not found" };
  if (order.status === "Cancelled") return { error: "This order is cancelled" };
  await attachShipments([order]);
  const shipment = findShipment(order, sellerId);
  if (!shipment) return { error: "Shipment not found" };
  if (shipment.shippingMode !== "charustore") {
    return { error: "This store uses its own courier" };
  }
  return { order, shipment };
};

const noteHistory = (shipment, note) => {
  shipment.history = shipment.history || [];
  shipment.history.push({ status: shipment.status, date: Date.now(), note });
};

const assignFleetRider = async (req, res) => {
  try {
    const loaded = await loadShipment(req.body.orderId, req.body.sellerId || "");
    if (loaded.error) return res.json({ success: false, message: loaded.error });
    const { order, shipment } = loaded;
    if (!isFleetShipment(shipment)) {
      return res.json({ success: false, message: "Switch this shipment to Charu fleet first" });
    }
    if (locked.includes(shipment.status)) {
      return res.json({ success: false, message: "This shipment is already on the way" });
    }

    const rider = await riderModel.findById(req.body.riderId);
    if (!rider || !rider.active) {
      return res.json({ success: false, message: "Choose an active rider" });
    }

    shipment.dispatchMode = "fleet";
    shipment.carrier = "charu_fleet";
    shipment.courierName = "Charu Store Logistics";
    shipment.carrierError = "";
    shipment.riderId = String(rider._id);
    shipment.riderName = rider.name;
    shipment.riderPhone = rider.phone;
    noteHistory(shipment, `Assigned to ${rider.name}`);
    order.markModified("shipments");
    await order.save();
    res.json({ success: true, message: `Assigned to ${rider.name}`, shipment });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

const setFleetMode = async (req, res) => {
  try {
    const mode = req.body.dispatchMode === "fleet" ? "fleet" : "3pl";
    const loaded = await loadShipment(req.body.orderId, req.body.sellerId || "");
    if (loaded.error) return res.json({ success: false, message: loaded.error });
    const { order, shipment } = loaded;
    if (locked.includes(shipment.status)) {
      return res.json({ success: false, message: "This shipment is already on the way" });
    }

    if (mode === "fleet") {
      if (shipment.awb) {
        return res.json({ success: false, message: "A courier AWB is already booked" });
      }
      shipment.dispatchMode = "fleet";
      shipment.carrier = "charu_fleet";
      shipment.courierName = "Charu Store Logistics";
      shipment.carrierError = "";
      shipment.trackingId = "";
      shipment.trackingUrl = "";
      noteHistory(shipment, "Switched to Charu fleet");
      order.markModified("shipments");
      await order.save();
      return res.json({ success: true, message: "Shipment moved to Charu fleet", shipment });
    }

    // Snapshot fleet state so a failed courier book does not leave the row as 3pl
    // while Logistics still shows Charu-fleet actions.
    const previous = {
      dispatchMode: shipment.dispatchMode,
      carrier: shipment.carrier,
      courierName: shipment.courierName,
      riderId: shipment.riderId,
      riderName: shipment.riderName,
      riderPhone: shipment.riderPhone,
      carrierError: shipment.carrierError,
      trackingId: shipment.trackingId,
      trackingUrl: shipment.trackingUrl,
      awb: shipment.awb,
      shipmentId: shipment.shipmentId,
      historyLength: (shipment.history || []).length,
    };

    const settings = await getDeliverySettings();
    const carrier = activeCarrier(settings);
    shipment.dispatchMode = "3pl";
    shipment.carrier = carrier;
    shipment.courierName = carrierName(carrier);
    shipment.riderId = "";
    shipment.riderName = "";
    shipment.riderPhone = "";
    shipment.carrierError = "";
    noteHistory(shipment, `Switched to ${carrierName(carrier)}`);
    const booking = await bookShipment(order, shipment);
    applyBooking(shipment, booking);

    if (!booking.booked) {
      shipment.dispatchMode = previous.dispatchMode;
      shipment.carrier = previous.carrier;
      shipment.courierName = previous.courierName;
      shipment.riderId = previous.riderId;
      shipment.riderName = previous.riderName;
      shipment.riderPhone = previous.riderPhone;
      shipment.carrierError = previous.carrierError;
      shipment.trackingId = previous.trackingId;
      shipment.trackingUrl = previous.trackingUrl;
      shipment.awb = previous.awb;
      shipment.shipmentId = previous.shipmentId;
      if (Array.isArray(shipment.history) && shipment.history.length > previous.historyLength) {
        shipment.history = shipment.history.slice(0, previous.historyLength);
      }
      order.markModified("shipments");
      await order.save();
      return res.json({
        success: false,
        message: booking.error || booking.reason || "Courier booking is pending",
        shipment,
      });
    }

    order.markModified("shipments");
    await order.save();
    res.json({
      success: true,
      message: shipment.awb ? `Booked. AWB ${shipment.awb}` : "Shipment created. AWB is not assigned yet.",
      shipment,
    });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

const setFleetStatus = async (req, res) => {
  try {
    const status = String(req.body.status || "");
    const loaded = await loadShipment(req.body.orderId, req.body.sellerId || "");
    if (loaded.error) return res.json({ success: false, message: loaded.error });
    const { order, shipment } = loaded;
    if (!isFleetShipment(shipment)) {
      return res.json({ success: false, message: "This shipment is not on Charu fleet" });
    }

    const current = shipment.status;
    const forward =
      (["Order Placed", "Packing"].includes(current) && status === "Ready to Dispatch") ||
      (current === "Ready to Dispatch" && status === "Shipped") ||
      (current === "Shipped" && status === "Out for delivery");
    if (!forward) {
      return res.json({ success: false, message: `${shipment.sellerName} is already ${current}` });
    }
    if ((status === "Shipped" || status === "Out for delivery") && !shipment.riderId) {
      return res.json({ success: false, message: "Assign a rider first" });
    }

    const note =
      status === "Shipped"
        ? `Picked up by ${shipment.riderName}`
        : status === "Out for delivery"
          ? `Out for delivery with ${shipment.riderName}`
          : "Marked ready for Charu fleet";
    pushShipmentStatus(shipment, status, note);

    if (status === "Out for delivery" && !order.deliveryOtp) {
      order.deliveryOtp = crypto.randomInt(100000, 999999).toString();
      order.otpVerified = false;
    }

    const previous = order.status;
    syncOrderFromShipments(order);
    order.markModified("shipments");
    await order.save();
    if (previous !== order.status) queueMail(() => notifyStatusChanged(order));
    res.json({ success: true, message: note, shipment, orderStatus: order.status });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

const deliverFleet = async (req, res) => {
  try {
    const otp = String(req.body.otp || "").trim();
    if (!otp) return res.json({ success: false, message: "OTP is required" });
    const loaded = await loadShipment(req.body.orderId, req.body.sellerId || "");
    if (loaded.error) return res.json({ success: false, message: loaded.error });
    const { order, shipment } = loaded;
    if (!isFleetShipment(shipment)) {
      return res.json({ success: false, message: "This shipment is not on Charu fleet" });
    }
    if (shipment.status !== "Out for delivery") {
      return res.json({ success: false, message: "Shipment is not out for delivery" });
    }
    if (order.otpVerified) {
      return res.json({ success: false, message: "OTP already verified" });
    }
    if (!order.deliveryOtp) {
      return res.json({ success: false, message: "Delivery code is not ready" });
    }
    if (!/^\d{4,8}$/.test(otp)) {
      return res.json({ success: false, message: "Invalid OTP" });
    }

    const expected = Buffer.from(String(order.deliveryOtp));
    const given = Buffer.from(otp);
    const isMatch =
      expected.length === given.length && crypto.timingSafeEqual(expected, given);
    if (!isMatch) return res.json({ success: false, message: "Invalid OTP" });

    pushShipmentStatus(shipment, "Delivered", "Delivery confirmed");
    const previous = order.status;
    syncOrderFromShipments(order);
    if (order.status === "Delivered") order.otpVerified = true;
    order.markModified("shipments");
    await order.save();

    if (order.status === "Delivered" && previous !== "Delivered") {
      try {
        await settleDeliveredRewards(order);
      } catch (rewardError) {
        console.error("Reward failed:", rewardError.message);
      }
      queueMail(() => notifyStatusChanged(order));
    }

    res.json({
      success: true,
      message: order.status === "Delivered" ? "Order delivered" : "Shipment delivered",
      shipment,
      orderStatus: order.status,
    });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

export { assignFleetRider, setFleetMode, setFleetStatus, deliverFleet };
