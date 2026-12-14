import { getDeliverySettings, quoteDelivery } from "../utils/delivery.js";
import { orderSubtotal } from "../utils/coupon.js";
import { testIthink } from "../utils/shipping.js";

const publicSettings = (settings) => ({
  defaultCharge: settings.defaultCharge,
  freeAbove: settings.freeAbove,
});

const presentSettings = (settings) => {
  const data = settings.toObject ? settings.toObject() : { ...settings };
  data.shiprocketPasswordSet = Boolean(
    data.shiprocketPassword || process.env.SHIPROCKET_PASSWORD,
  );
  data.nimbusPasswordSet = Boolean(data.nimbusPassword || process.env.NIMBUSPOST_PASSWORD);
  data.ithinkTokenSet = Boolean(data.ithinkAccessToken || process.env.ITHINK_ACCESS_TOKEN);
  data.ithinkSecretSet = Boolean(data.ithinkSecret || process.env.ITHINK_SECRET_KEY);
  delete data.shiprocketPassword;
  delete data.nimbusPassword;
  delete data.ithinkAccessToken;
  delete data.ithinkSecret;
  return data;
};

const getPublicDelivery = async (req, res) => {
  try {
    const settings = await getDeliverySettings();
    res.json({ success: true, settings: publicSettings(settings) });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const adminDelivery = async (req, res) => {
  try {
    const settings = await getDeliverySettings();
    res.json({ success: true, settings: presentSettings(settings) });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const updateDeliverySettings = async (req, res) => {
  try {
    const defaultCharge = Number(req.body.defaultCharge);
    const freeAbove = Number(req.body.freeAbove);
    const fastCharge = Number(req.body.fastCharge ?? 0);
    const fastEnabled = Boolean(req.body.fastEnabled);
    if (!Number.isFinite(defaultCharge) || defaultCharge < 0) {
      return res.json({ success: false, message: "Enter a valid default charge" });
    }
    if (!Number.isFinite(freeAbove) || freeAbove < 0) {
      return res.json({ success: false, message: "Enter a valid free-delivery amount" });
    }
    if (!Number.isFinite(fastCharge) || fastCharge < 0) {
      return res.json({ success: false, message: "Enter a valid fast delivery charge" });
    }

    const settings = await getDeliverySettings();
    settings.defaultCharge = defaultCharge;
    settings.freeAbove = freeAbove;
    settings.fastEnabled = fastEnabled;
    settings.fastCharge = fastCharge;
    await settings.save();
    res.json({ success: true, message: "Delivery settings saved", settings: presentSettings(settings) });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const addDeliveryRule = async (req, res) => {
  try {
    const scope = req.body.scope === "state" ? "state" : "pincode";
    const freeAlways = Boolean(req.body.freeAlways);
    const charge = freeAlways ? 0 : Number(req.body.charge);
    let value = String(req.body.value || "").trim();

    if (scope === "pincode") {
      value = value.replace(/\D/g, "");
      if (!/^\d{6}$/.test(value)) {
        return res.json({ success: false, message: "Enter a 6-digit pincode" });
      }
    } else if (!value) {
      return res.json({ success: false, message: "Enter a state name" });
    } else {
      value = value.toLowerCase();
    }

    if (!freeAlways && (!Number.isFinite(charge) || charge < 0)) {
      return res.json({ success: false, message: "Enter a delivery charge" });
    }

    const settings = await getDeliverySettings();
    const exists = settings.rules.some(
      (rule) => rule.scope === scope && rule.value === value,
    );
    if (exists) {
      return res.json({ success: false, message: "This rule already exists" });
    }

    settings.rules.push({ scope, value, charge: freeAlways ? 0 : charge, freeAlways });
    await settings.save();
    res.json({ success: true, message: "Delivery rule added", settings: presentSettings(settings) });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const removeDeliveryRule = async (req, res) => {
  try {
    const settings = await getDeliverySettings();
    settings.rules = settings.rules.filter(
      (rule) => String(rule._id) !== String(req.body.id),
    );
    await settings.save();
    res.json({ success: true, message: "Rule removed", settings: presentSettings(settings) });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const addFastRule = async (req, res) => {
  try {
    const pincode = String(req.body.pincode || "").replace(/\D/g, "");
    const charge = Number(req.body.charge);
    if (!/^\d{6}$/.test(pincode)) {
      return res.json({ success: false, message: "Enter a 6-digit pincode" });
    }
    if (!Number.isFinite(charge) || charge < 0) {
      return res.json({ success: false, message: "Enter a fast delivery charge" });
    }

    const settings = await getDeliverySettings();
    if (!settings.fastRules) settings.fastRules = [];
    const exists = settings.fastRules.some((rule) => rule.pincode === pincode);
    if (exists) {
      return res.json({ success: false, message: "This pincode already has a fast charge" });
    }

    settings.fastRules.push({ pincode, charge });
    await settings.save();
    res.json({ success: true, message: "Fast delivery charge added", settings: presentSettings(settings) });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const removeFastRule = async (req, res) => {
  try {
    const settings = await getDeliverySettings();
    settings.fastRules = (settings.fastRules || []).filter(
      (rule) => String(rule._id) !== String(req.body.id),
    );
    await settings.save();
    res.json({ success: true, message: "Fast delivery charge removed", settings: presentSettings(settings) });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const updateCarrier = async (req, res) => {
  try {
    const carrier =
      req.body.carrier === "nimbuspost"
        ? "nimbuspost"
        : req.body.carrier === "ithink"
          ? "ithink"
          : "shiprocket";
    const settings = await getDeliverySettings();
    settings.carrier = carrier;
    settings.shiprocketEmail = String(req.body.shiprocketEmail || "").trim();
    settings.nimbusEmail = String(req.body.nimbusEmail || "").trim();
    settings.shiprocketPickup = String(req.body.shiprocketPickup || "Primary").trim() || "Primary";
    settings.pickupName = String(req.body.pickupName || "").trim();
    settings.pickupPhone = String(req.body.pickupPhone || "").replace(/\D/g, "").slice(0, 10);
    settings.pickupStreet = String(req.body.pickupStreet || "").trim();
    settings.pickupCity = String(req.body.pickupCity || "").trim();
    settings.pickupState = String(req.body.pickupState || "").trim();
    settings.pickupPincode = String(req.body.pickupPincode || "").replace(/\D/g, "").slice(0, 6);
    settings.ithinkWarehouseId = String(req.body.ithinkWarehouseId || "").trim();
    if (String(req.body.shiprocketPassword || "").trim()) {
      settings.shiprocketPassword = String(req.body.shiprocketPassword);
    }
    if (String(req.body.nimbusPassword || "").trim()) {
      settings.nimbusPassword = String(req.body.nimbusPassword);
    }
    if (String(req.body.ithinkAccessToken || "").trim()) {
      settings.ithinkAccessToken = String(req.body.ithinkAccessToken).trim();
    }
    if (String(req.body.ithinkSecret || "").trim()) {
      settings.ithinkSecret = String(req.body.ithinkSecret).trim();
    }
    await settings.save();
    res.json({
      success: true,
      message: "Shipping service saved. Customer delivery charges stay the same.",
      settings: presentSettings(settings),
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const testCarrier = async (req, res) => {
  try {
    const result = await testIthink({
      accessToken: req.body.ithinkAccessToken,
      secretKey: req.body.ithinkSecret,
    });
    const count = result.warehouses.length;
    res.json({
      success: true,
      message: count
        ? `iThink connected. ${count} warehouse${count === 1 ? "" : "s"} found. No shipment was created.`
        : "iThink connected, but no warehouse is saved in the iThink account yet.",
      warehouses: result.warehouses,
    });
  } catch (error) {
    console.log(error.message);
    res.json({ success: false, message: error.message });
  }
};

const parseFleetPins = (value) => {
  const source = Array.isArray(value) ? value.join(",") : String(value || "");
  return [
    ...new Set(
      source
        .split(/[\s,]+/)
        .map((part) => String(part).replace(/\D/g, ""))
        .filter((pin) => /^\d{6}$/.test(pin)),
    ),
  ];
};

const updateFleet = async (req, res) => {
  try {
    const settings = await getDeliverySettings();
    settings.fleetEnabled = Boolean(req.body.fleetEnabled);
    settings.fleetPincodes = parseFleetPins(req.body.fleetPincodes);
    await settings.save();
    res.json({
      success: true,
      message: "Charu fleet zones saved",
      settings: presentSettings(settings),
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const quote = async (req, res) => {
  try {
    const subtotal = orderSubtotal(req.body.items || []);
    const amount = Number(req.body.subtotal);
    const result = await quoteDelivery({
      subtotal: subtotal > 0 ? subtotal : amount || 0,
      pincode: req.body.pincode || req.body.zipcode,
      state: req.body.state,
      speed: req.body.speed === "fast" ? "fast" : "standard",
    });
    res.json({ success: true, ...result });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

export {
  getPublicDelivery,
  adminDelivery,
  updateDeliverySettings,
  addDeliveryRule,
  removeDeliveryRule,
  addFastRule,
  removeFastRule,
  updateCarrier,
  testCarrier,
  updateFleet,
  quote,
};
