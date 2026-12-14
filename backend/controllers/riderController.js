import orderModel from "../models/orderModel.js";
import riderModel from "../models/riderModel.js";

const digits = (value) => String(value || "").replace(/\D/g, "");

const parseZones = (value) => {
  const source = Array.isArray(value) ? value.join(",") : String(value || "");
  return [
    ...new Set(
      source
        .split(/[\s,]+/)
        .map((part) => digits(part))
        .filter((pin) => /^\d{6}$/.test(pin)),
    ),
  ];
};

const riderLoads = async () => {
  const orders = await orderModel
    .find({
      status: { $nin: ["Delivered", "Cancelled"] },
      "shipments.riderId": { $nin: ["", null] },
    })
    .select("shipments.riderId shipments.status");
  const load = {};
  for (const order of orders) {
    for (const shipment of order.shipments || []) {
      if (!shipment.riderId) continue;
      if (["Delivered", "Cancelled"].includes(shipment.status)) continue;
      load[shipment.riderId] = (load[shipment.riderId] || 0) + 1;
    }
  }
  return load;
};

const listRiders = async (req, res) => {
  try {
    const riders = await riderModel.find({}).sort({ active: -1, name: 1 });
    const load = await riderLoads();
    res.json({
      success: true,
      riders: riders.map((rider) => ({
        ...rider.toObject(),
        currentLoad: load[String(rider._id)] || 0,
      })),
    });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

const saveRider = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const phone = digits(req.body.phone).slice(-10);
    const vehicleNo = String(req.body.vehicleNo || "").trim();
    const active = req.body.active !== false && req.body.active !== "false";
    const zones = parseZones(req.body.zones);

    if (name.length < 2) {
      return res.json({ success: false, message: "Enter the rider name" });
    }
    if (!/^\d{10}$/.test(phone)) {
      return res.json({ success: false, message: "Enter a 10-digit phone number" });
    }

    const duplicate = await riderModel.findOne({
      phone,
      ...(req.body.id ? { _id: { $ne: req.body.id } } : {}),
    });
    if (duplicate) {
      return res.json({ success: false, message: "A rider with this phone already exists" });
    }

    const payload = { name, phone, vehicleNo, active, zones };
    const rider = req.body.id
      ? await riderModel.findByIdAndUpdate(req.body.id, payload, { new: true })
      : await riderModel.create(payload);
    if (!rider) return res.json({ success: false, message: "Rider not found" });

    res.json({
      success: true,
      message: req.body.id ? "Rider updated" : "Rider added",
      rider,
    });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

const deactivateRider = async (req, res) => {
  try {
    const rider = await riderModel.findByIdAndUpdate(
      req.body.id,
      { active: false },
      { new: true },
    );
    if (!rider) return res.json({ success: false, message: "Rider not found" });
    res.json({ success: true, message: "Rider deactivated", rider });
  } catch (error) {
    console.error(error);
    res.json({ success: false, message: error.message });
  }
};

export { listRiders, saveRider, deactivateRider };
