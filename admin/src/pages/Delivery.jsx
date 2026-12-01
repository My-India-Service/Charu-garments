import axios from "axios";
import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { backendUrl, currency } from "../App";

const Delivery = ({ token }) => {
  const [settings, setSettings] = useState({
    defaultCharge: 10,
    freeAbove: 0,
    fastEnabled: false,
    fastCharge: 0,
    rules: [],
    fastRules: [],
  });
  const [form, setForm] = useState({
    defaultCharge: "10",
    freeAbove: "0",
    fastEnabled: false,
    fastCharge: "0",
  });
  const [fastRule, setFastRule] = useState({ pincode: "", charge: "" });
  const [rule, setRule] = useState({
    scope: "pincode",
    value: "",
    charge: "",
    freeAlways: false,
  });
  const [saving, setSaving] = useState(false);
  const [carrierForm, setCarrierForm] = useState({
    carrier: "shiprocket",
    shiprocketEmail: "",
    shiprocketPassword: "",
    shiprocketPickup: "Primary",
    nimbusEmail: "",
    nimbusPassword: "",
    pickupName: "",
    pickupPhone: "",
    pickupStreet: "",
    pickupCity: "",
    pickupState: "",
    pickupPincode: "",
    shiprocketPasswordSet: false,
    nimbusPasswordSet: false,
    ithinkAccessToken: "",
    ithinkSecret: "",
    ithinkWarehouseId: "",
    ithinkTokenSet: false,
    ithinkSecretSet: false,
  });
  const [ithinkWarehouses, setIthinkWarehouses] = useState([]);
  const [testing, setTesting] = useState(false);

  const applySettings = (next) => {
    setSettings(next);
    setForm({
      defaultCharge: String(next.defaultCharge ?? 0),
      freeAbove: String(next.freeAbove ?? 0),
      fastEnabled: Boolean(next.fastEnabled),
      fastCharge: String(next.fastCharge ?? 0),
    });
    setCarrierForm((current) => ({
      ...current,
      carrier:
        next.carrier === "nimbuspost" ? "nimbuspost" : next.carrier === "ithink" ? "ithink" : "shiprocket",
      shiprocketEmail: next.shiprocketEmail || "",
      shiprocketPassword: "",
      shiprocketPickup: next.shiprocketPickup || "Primary",
      nimbusEmail: next.nimbusEmail || "",
      nimbusPassword: "",
      pickupName: next.pickupName || "",
      pickupPhone: next.pickupPhone || "",
      pickupStreet: next.pickupStreet || "",
      pickupCity: next.pickupCity || "",
      pickupState: next.pickupState || "",
      pickupPincode: next.pickupPincode || "",
      shiprocketPasswordSet: Boolean(next.shiprocketPasswordSet),
      nimbusPasswordSet: Boolean(next.nimbusPasswordSet),
      ithinkAccessToken: "",
      ithinkSecret: "",
      ithinkWarehouseId: next.ithinkWarehouseId || "",
      ithinkTokenSet: Boolean(next.ithinkTokenSet),
      ithinkSecretSet: Boolean(next.ithinkSecretSet),
    }));
  };

  const load = async () => {
    try {
      const response = await axios.get(backendUrl + "/api/delivery/admin", {
        headers: { token },
      });
      if (response.data.success) applySettings(response.data.settings);
    } catch (error) {
      toast.error("Could not load delivery settings");
    }
  };

  useEffect(() => {
    load();
  }, [token]);

  const saveSettings = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await axios.post(
        backendUrl + "/api/delivery/settings",
        {
          defaultCharge: Number(form.defaultCharge),
          freeAbove: Number(form.freeAbove),
          fastEnabled: form.fastEnabled,
          fastCharge: Number(form.fastCharge),
        },
        { headers: { token } },
      );
      if (response.data.success) {
        applySettings(response.data.settings);
        toast.success(response.data.message);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const saveCarrier = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await axios.post(
        backendUrl + "/api/delivery/carrier",
        carrierForm,
        { headers: { token } },
      );
      if (response.data.success) {
        applySettings(response.data.settings);
        toast.success(response.data.message);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const testIthinkConnection = async () => {
    setTesting(true);
    try {
      const response = await axios.post(
        backendUrl + "/api/delivery/carrier/test",
        {
          ithinkAccessToken: carrierForm.ithinkAccessToken,
          ithinkSecret: carrierForm.ithinkSecret,
        },
        { headers: { token } },
      );
      if (response.data.success) {
        const warehouses = response.data.warehouses || [];
        setIthinkWarehouses(warehouses);
        if (!carrierForm.ithinkWarehouseId && warehouses[0]?.id) {
          setCarrierForm((data) => ({ ...data, ithinkWarehouseId: warehouses[0].id }));
        }
        toast.success(response.data.message);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setTesting(false);
    }
  };

  const addRule = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await axios.post(
        backendUrl + "/api/delivery/rule",
        {
          scope: rule.scope,
          value: rule.value,
          charge: rule.freeAlways ? 0 : Number(rule.charge),
          freeAlways: rule.freeAlways,
        },
        { headers: { token } },
      );
      if (response.data.success) {
        applySettings(response.data.settings);
        setRule({ scope: "pincode", value: "", charge: "", freeAlways: false });
        toast.success(response.data.message);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const addFastRule = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await axios.post(
        backendUrl + "/api/delivery/fast-rule",
        { pincode: fastRule.pincode, charge: Number(fastRule.charge) },
        { headers: { token } },
      );
      if (response.data.success) {
        applySettings(response.data.settings);
        setFastRule({ pincode: "", charge: "" });
        toast.success(response.data.message);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const removeFastRule = async (id) => {
    try {
      const response = await axios.post(
        backendUrl + "/api/delivery/fast-rule/remove",
        { id },
        { headers: { token } },
      );
      if (response.data.success) {
        applySettings(response.data.settings);
        toast.success(response.data.message);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  const removeRule = async (id) => {
    try {
      const response = await axios.post(
        backendUrl + "/api/delivery/rule/remove",
        { id },
        { headers: { token } },
      );
      if (response.data.success) {
        applySettings(response.data.settings);
        toast.success(response.data.message);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-medium text-gray-800">Delivery charges</h1>
        <p className="text-sm text-gray-500 mt-1">
          A matching pincode is used first, then the state, then the default
          charge. A free rule stays free even on small orders. Every other
          charge becomes free once the order reaches the amount below.
        </p>
      </div>

      <form
        onSubmit={saveCarrier}
        className="bg-white border border-gray-200 rounded-xl p-5 grid sm:grid-cols-2 gap-4"
      >
        <div className="sm:col-span-2">
          <h2 className="text-base font-medium text-gray-800">Shipping service</h2>
          <p className="text-sm text-gray-500 mt-1">
            Stores can use their own courier or this Charu Store service. Customer delivery charges below stay the same.
          </p>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">Charu Store courier</span>
          <select
            value={carrierForm.carrier}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, carrier: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          >
            <option value="shiprocket">Shiprocket</option>
            <option value="nimbuspost">NimbusPost</option>
            <option value="ithink">iThink Logistics</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">Shiprocket pickup location name</span>
          <input
            value={carrierForm.shiprocketPickup}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, shiprocketPickup: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
          <span className="text-xs text-gray-400">Must match a pickup location already saved in Shiprocket.</span>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">Shiprocket email</span>
          <input
            value={carrierForm.shiprocketEmail}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, shiprocketEmail: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">
            Shiprocket password {carrierForm.shiprocketPasswordSet ? "(saved)" : ""}
          </span>
          <input
            type="password"
            value={carrierForm.shiprocketPassword}
            placeholder={carrierForm.shiprocketPasswordSet ? "Leave blank to keep the saved password" : ""}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, shiprocketPassword: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">NimbusPost email</span>
          <input
            value={carrierForm.nimbusEmail}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, nimbusEmail: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">
            NimbusPost password {carrierForm.nimbusPasswordSet ? "(saved)" : ""}
          </span>
          <input
            type="password"
            value={carrierForm.nimbusPassword}
            placeholder={carrierForm.nimbusPasswordSet ? "Leave blank to keep the saved password" : ""}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, nimbusPassword: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">
            iThink access token {carrierForm.ithinkTokenSet ? "(saved)" : ""}
          </span>
          <input
            value={carrierForm.ithinkAccessToken}
            placeholder={carrierForm.ithinkTokenSet ? "Leave blank to keep the saved token" : ""}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, ithinkAccessToken: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">
            iThink secret key {carrierForm.ithinkSecretSet ? "(saved)" : ""}
          </span>
          <input
            type="password"
            value={carrierForm.ithinkSecret}
            placeholder={carrierForm.ithinkSecretSet ? "Leave blank to keep the saved secret" : ""}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, ithinkSecret: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-gray-600">iThink warehouse id</span>
          <input
            value={carrierForm.ithinkWarehouseId}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, ithinkWarehouseId: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
          <span className="text-xs text-gray-400">
            Save the token and secret, then use Test connection. It lists warehouses and does not create a shipment.
          </span>
          <button
            type="button"
            disabled={testing}
            onClick={testIthinkConnection}
            className="mt-1 w-fit rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 disabled:opacity-60"
          >
            {testing ? "Testing..." : "Test iThink connection"}
          </button>
          {ithinkWarehouses.length > 0 && (
            <ul className="mt-2 text-xs text-gray-600 space-y-1">
              {ithinkWarehouses.map((warehouse) => (
                <li key={warehouse.id}>
                  {warehouse.id} · {warehouse.name}
                  {warehouse.city ? ` · ${warehouse.city}` : ""} · {warehouse.status}
                </li>
              ))}
            </ul>
          )}
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-gray-600">Charu warehouse pickup address</span>
          <input
            value={carrierForm.pickupStreet}
            placeholder="Street"
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, pickupStreet: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">Warehouse name</span>
          <input
            value={carrierForm.pickupName}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, pickupName: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">Warehouse phone</span>
          <input
            value={carrierForm.pickupPhone}
            onChange={(event) =>
              setCarrierForm((data) => ({
                ...data,
                pickupPhone: event.target.value.replace(/\D/g, "").slice(0, 10),
              }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">City</span>
          <input
            value={carrierForm.pickupCity}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, pickupCity: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">State</span>
          <input
            value={carrierForm.pickupState}
            onChange={(event) =>
              setCarrierForm((data) => ({ ...data, pickupState: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">Pincode</span>
          <input
            value={carrierForm.pickupPincode}
            onChange={(event) =>
              setCarrierForm((data) => ({
                ...data,
                pickupPincode: event.target.value.replace(/\D/g, "").slice(0, 6),
              }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <div className="sm:col-span-2">
          <button
            disabled={saving}
            className="rounded-lg bg-slate-900 text-white px-4 py-2 text-sm disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save shipping service"}
          </button>
        </div>
      </form>

      <form
        onSubmit={saveSettings}
        className="bg-white border border-gray-200 rounded-xl p-5 grid sm:grid-cols-2 gap-4"
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">Default delivery charge</span>
          <input
            type="number"
            min="0"
            required
            value={form.defaultCharge}
            onChange={(event) =>
              setForm((data) => ({ ...data, defaultCharge: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">
            Free delivery when order is at least ({currency})
          </span>
          <input
            type="number"
            min="0"
            required
            value={form.freeAbove}
            onChange={(event) =>
              setForm((data) => ({ ...data, freeAbove: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
          <span className="text-xs text-gray-400">Use 0 to turn this off.</span>
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700 sm:col-span-2">
          <input
            type="checkbox"
            checked={form.fastEnabled}
            onChange={(event) =>
              setForm((data) => ({ ...data, fastEnabled: event.target.checked }))
            }
          />
          Offer fast delivery at checkout
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-gray-600">
            Default fast delivery extra ({currency})
          </span>
          <input
            type="number"
            min="0"
            required
            value={form.fastCharge}
            onChange={(event) =>
              setForm((data) => ({ ...data, fastCharge: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
          <span className="text-xs text-gray-400">
            Added on top of the normal shipping charge. A pincode rule below replaces this amount.
          </span>
        </label>
        <div className="sm:col-span-2">
          <button
            disabled={saving}
            className="bg-gray-900 text-white text-sm px-5 py-2.5 rounded-lg disabled:opacity-60"
          >
            Save settings
          </button>
        </div>
      </form>

      <form
        onSubmit={addRule}
        className="bg-white border border-gray-200 rounded-xl p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">Applies to</span>
          <select
            value={rule.scope}
            onChange={(event) =>
              setRule((data) => ({ ...data, scope: event.target.value, value: "" }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2 bg-white"
          >
            <option value="pincode">Pincode</option>
            <option value="state">State</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">
            {rule.scope === "pincode" ? "Pincode" : "State"}
          </span>
          <input
            required
            value={rule.value}
            maxLength={rule.scope === "pincode" ? 6 : 40}
            placeholder={rule.scope === "pincode" ? "110001" : "Delhi"}
            onChange={(event) =>
              setRule((data) => ({ ...data, value: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">Charge ({currency})</span>
          <input
            type="number"
            min="0"
            required={!rule.freeAlways}
            disabled={rule.freeAlways}
            value={rule.freeAlways ? "0" : rule.charge}
            onChange={(event) =>
              setRule((data) => ({ ...data, charge: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2 disabled:bg-gray-50"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700 pb-2">
          <input
            type="checkbox"
            checked={rule.freeAlways}
            onChange={(event) =>
              setRule((data) => ({ ...data, freeAlways: event.target.checked }))
            }
          />
          Free on any order amount
        </label>
        <div className="lg:col-span-4">
          <button
            disabled={saving}
            className="bg-gray-900 text-white text-sm px-5 py-2.5 rounded-lg disabled:opacity-60"
          >
            Add rule
          </button>
        </div>
      </form>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-500">
            <tr>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Place</th>
              <th className="px-4 py-3 font-medium">Charge</th>
              <th className="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {settings.rules?.length === 0 && (
              <tr>
                <td colSpan="4" className="px-4 py-8 text-center text-gray-400">
                  No pincode or state rules yet. The default charge is used.
                </td>
              </tr>
            )}
            {settings.rules?.map((item) => (
              <tr key={item._id} className="border-t border-gray-100">
                <td className="px-4 py-3 capitalize">{item.scope}</td>
                <td className="px-4 py-3 capitalize">{item.value}</td>
                <td className="px-4 py-3">
                  {item.freeAlways || item.charge === 0
                    ? "Free on any order"
                    : `${currency}${item.charge}`}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => removeRule(item._id)}
                    className="text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h2 className="text-lg font-medium text-gray-800">Fast delivery by pincode</h2>
        <p className="text-sm text-gray-500 mt-1">
          These amounts replace the default fast extra for that pincode. Other pincodes use the default extra.
        </p>
      </div>

      <form
        onSubmit={addFastRule}
        className="bg-white border border-gray-200 rounded-xl p-5 grid sm:grid-cols-2 gap-4 items-end"
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">Pincode</span>
          <input
            required
            maxLength={6}
            value={fastRule.pincode}
            placeholder="110001"
            onChange={(event) =>
              setFastRule((data) => ({ ...data, pincode: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-gray-600">Fast extra ({currency})</span>
          <input
            type="number"
            min="0"
            required
            value={fastRule.charge}
            onChange={(event) =>
              setFastRule((data) => ({ ...data, charge: event.target.value }))
            }
            className="border border-gray-200 rounded-lg px-3 py-2"
          />
        </label>
        <div className="sm:col-span-2">
          <button
            disabled={saving}
            className="bg-gray-900 text-white text-sm px-5 py-2.5 rounded-lg disabled:opacity-60"
          >
            Add fast charge
          </button>
        </div>
      </form>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-500">
            <tr>
              <th className="px-4 py-3 font-medium">Pincode</th>
              <th className="px-4 py-3 font-medium">Fast extra</th>
              <th className="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {settings.fastRules?.length === 0 && (
              <tr>
                <td colSpan="3" className="px-4 py-8 text-center text-gray-400">
                  No pincode overrides. The default fast extra is used.
                </td>
              </tr>
            )}
            {settings.fastRules?.map((item) => (
              <tr key={item._id} className="border-t border-gray-100">
                <td className="px-4 py-3">{item.pincode}</td>
                <td className="px-4 py-3">
                  {currency}
                  {item.charge}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => removeFastRule(item._id)}
                    className="text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Delivery;
