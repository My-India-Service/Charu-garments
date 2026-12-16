import http from "../api/http";
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";

const inputClass =
  "w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-400";

const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-stone-900 px-3 py-2 text-xs font-medium text-white shadow-sm transition-all duration-200 hover:bg-black hover:scale-[1.02] hover:shadow-md active:scale-[0.97] active:bg-black disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100 disabled:active:scale-100";

const btnPrimaryLg =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all duration-200 hover:bg-black hover:scale-[1.02] hover:shadow-md active:scale-[0.97] active:bg-black disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100 disabled:active:scale-100";

const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 transition-all duration-200 hover:border-stone-400 hover:bg-stone-50 hover:scale-[1.02] active:scale-[0.97] active:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100 disabled:active:scale-100";

const btnSecondaryLg =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition-all duration-200 hover:border-stone-400 hover:bg-stone-50 hover:scale-[1.02] active:scale-[0.97] active:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100 disabled:active:scale-100";

const pillClass = (active) =>
  `rounded-full px-3 py-1.5 text-sm transition-all duration-200 ${
    active
      ? "bg-stone-900 text-white shadow-sm scale-[1.02]"
      : "bg-white text-stone-600 border border-stone-200 hover:border-stone-400 hover:bg-stone-50 hover:scale-[1.02] active:scale-[0.97] active:bg-stone-100"
  }`;

const tabClass = (active) =>
  `rounded-full px-4 py-2 text-sm transition-all duration-200 ${
    active
      ? "bg-stone-900 text-white shadow-sm scale-[1.02]"
      : "bg-stone-100 text-stone-600 hover:bg-stone-200 hover:scale-[1.02] active:scale-[0.97] active:bg-stone-300"
  }`;

const Spinner = ({ className = "h-3.5 w-3.5 border-white/30 border-t-white" }) => (
  <span className={`inline-block rounded-full border-2 animate-spin ${className}`} />
);

const isFleet = (shipment) =>
  shipment?.dispatchMode === "fleet" || shipment?.carrier === "charu_fleet";

const channelLabel = (shipment) => {
  if (isFleet(shipment)) return "Charu fleet";
  if (shipment?.carrier === "ithink") return "iThink";
  if (shipment?.carrier === "nimbuspost") return "NimbusPost";
  return "Shiprocket";
};

const rowKey = (row) => `${row.orderId}-${row.shipment?.sellerId || "charu"}`;

const moving = ["Shipped", "Out for delivery", "Delivered", "Cancelled"];

const Logistic = () => {
  const [token, setToken] = useState(() => localStorage.getItem("logisticToken") || "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [tab, setTab] = useState("shipments");
  const [rows, setRows] = useState([]);
  const [riders, setRiders] = useState([]);
  const [fleetEnabled, setFleetEnabled] = useState(false);
  const [pins, setPins] = useState("");
  const [channel, setChannel] = useState("all");
  const [busy, setBusy] = useState("");
  const [picks, setPicks] = useState({});
  const [otps, setOtps] = useState({});
  const [riderForm, setRiderForm] = useState({
    id: "",
    name: "",
    phone: "",
    vehicleNo: "",
    zones: "",
    active: true,
  });

  useEffect(() => {
    if (token) localStorage.setItem("logisticToken", token);
    else localStorage.removeItem("logisticToken");
  }, [token]);

  const auth = { headers: { token } };

  const fail = (error) => {
    const message = error.response?.data?.message || error.message;
    if (/not authorized/i.test(message || "")) setToken("");
    toast.error(message || "Request failed");
  };

  const load = async () => {
    try {
      const [tracking, riderList, settings] = await Promise.all([
        http.get("/api/order/tracking", auth),
        http.post("/api/rider/list", {}, auth),
        http.get("/api/delivery/admin", auth),
      ]);
      if (!tracking.data.success) throw new Error(tracking.data.message);
      if (!riderList.data.success) throw new Error(riderList.data.message);
      if (!settings.data.success) throw new Error(settings.data.message);
      setRows(tracking.data.rows || []);
      setRiders(riderList.data.riders || []);
      const saved = settings.data.settings || {};
      setFleetEnabled(Boolean(saved.fleetEnabled));
      setPins((saved.fleetPincodes || []).join("\n"));
    } catch (error) {
      fail(error);
    }
  };

  useEffect(() => {
    if (token) load();
  }, [token]);

  const shipments = useMemo(() => {
    return rows.filter((row) => {
      const shipment = row.shipment || {};
      if (shipment.shippingMode === "own") return false;
      if (channel === "fleet" && !isFleet(shipment)) return false;
      if (channel === "3pl" && isFleet(shipment)) return false;
      if (channel !== "closed" && ["Delivered", "Cancelled"].includes(shipment.status)) return false;
      if (channel === "closed" && !["Delivered", "Cancelled"].includes(shipment.status)) return false;
      return true;
    });
  }, [rows, channel]);

  const signIn = async (event) => {
    event.preventDefault();
    setSigningIn(true);
    try {
      const response = await http.post("/api/user/admin", { email, password });
      if (!response.data.success) {
        toast.error(response.data.message || "Invalid credentials");
        return;
      }
      setToken(response.data.token);
      setPassword("");
    } catch (error) {
      fail(error);
    } finally {
      setSigningIn(false);
    }
  };

  const run = async (key, url, body) => {
    setBusy(key);
    try {
      const response = await http.post(url, body, auth);
      if (!response.data.success) throw new Error(response.data.message);
      toast.success(response.data.message);
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      try {
        if (localStorage.getItem("logisticToken")) await load();
      } catch {
        // keep toast from fail(); list refresh is best-effort
      }
      setBusy("");
    }
  };

  const saveZones = () =>
    run("zones", "/api/delivery/fleet", { fleetEnabled, fleetPincodes: pins });

  const saveRider = async (event) => {
    event.preventDefault();
    const saved = await run(riderForm.id || "rider-new", "/api/rider/save", riderForm);
    if (saved) {
      setRiderForm({ id: "", name: "", phone: "", vehicleNo: "", zones: "", active: true });
    }
  };

  const ridersFor = (pin) =>
    riders
      .filter((rider) => rider.active)
      .slice()
      .sort((a, b) => {
        const score = (rider) =>
          (rider.zones || []).includes(pin) ? 0 : (rider.zones || []).length === 0 ? 1 : 2;
        return score(a) - score(b);
      });

  if (!token) {
    return (
      <div className="min-h-screen bg-stone-100 text-stone-900">
        <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
          <p className="text-xs uppercase tracking-[0.2em] text-stone-500">Charu Store</p>
          <h1 className="mt-2 text-3xl font-semibold">Logistics</h1>
          <p className="mt-2 text-sm text-stone-500">
            Riders, local zones, and shipment assignment. This page is separate from the store and the admin dashboard.
          </p>
          <form onSubmit={signIn} className="mt-8 space-y-3 rounded-2xl bg-white p-5 shadow-sm">
            <label className="block text-sm">
              Email
              <input
                className={`${inputClass} mt-1`}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label className="block text-sm">
              Password
              <input
                className={`${inputClass} mt-1`}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button
              type="submit"
              disabled={signingIn}
              className={`${btnPrimaryLg} w-full py-3`}
            >
              {signingIn && <Spinner />}
              {signingIn ? "Signing in…" : "Open logistics"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100 text-stone-800">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-stone-400">Charu Store</p>
            <h1 className="text-xl font-semibold text-stone-900">Logistics</h1>
          </div>
          <button
            type="button"
            onClick={() => setToken("")}
            className={btnSecondary}
          >
            Sign out
          </button>
        </div>
        <div className="mx-auto flex max-w-5xl gap-2 px-4 pb-3">
          {[
            ["shipments", "Shipments"],
            ["riders", "Riders"],
            ["zones", "Zones"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={tabClass(tab === id)}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5">
        {tab === "zones" && (
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="text-lg font-medium text-stone-900">Local fleet zones</h2>
            <p className="mt-1 text-sm text-stone-500">
              Pincodes in this list default to Charu riders. Every other pincode stays on iThink or the active courier. You can still switch a shipment before pickup.
            </p>
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={fleetEnabled}
                onChange={(event) => setFleetEnabled(event.target.checked)}
              />
              Use Charu fleet for these pincodes
            </label>
            <textarea
              className={`${inputClass} mt-3 min-h-36`}
              placeholder={"534202\n534201"}
              value={pins}
              onChange={(event) => setPins(event.target.value)}
            />
            <button
              type="button"
              disabled={busy === "zones"}
              onClick={saveZones}
              className={`mt-3 ${btnPrimaryLg}`}
            >
              {busy === "zones" && <Spinner />}
              {busy === "zones" ? "Saving…" : "Save zones"}
            </button>
          </section>
        )}

        {tab === "riders" && (
          <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
            <form onSubmit={saveRider} className="rounded-2xl bg-white p-5 shadow-sm">
              <h2 className="text-lg font-medium text-stone-900">
                {riderForm.id ? "Edit rider" : "Add rider"}
              </h2>
              <div className="mt-3 space-y-3">
                <input
                  className={inputClass}
                  placeholder="Name"
                  value={riderForm.name}
                  onChange={(event) => setRiderForm((form) => ({ ...form, name: event.target.value }))}
                  required
                />
                <input
                  className={inputClass}
                  placeholder="Phone"
                  value={riderForm.phone}
                  onChange={(event) => setRiderForm((form) => ({ ...form, phone: event.target.value }))}
                  required
                />
                <input
                  className={inputClass}
                  placeholder="Bike number"
                  value={riderForm.vehicleNo}
                  onChange={(event) =>
                    setRiderForm((form) => ({ ...form, vehicleNo: event.target.value }))
                  }
                />
                <textarea
                  className={`${inputClass} min-h-20`}
                  placeholder="Zones, one pincode per line"
                  value={riderForm.zones}
                  onChange={(event) => setRiderForm((form) => ({ ...form, zones: event.target.value }))}
                />
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={riderForm.active}
                    onChange={(event) =>
                      setRiderForm((form) => ({ ...form, active: event.target.checked }))
                    }
                  />
                  Active
                </label>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="submit"
                  disabled={busy === (riderForm.id || "rider-new")}
                  className={btnPrimaryLg}
                >
                  {busy === (riderForm.id || "rider-new") && <Spinner />}
                  {riderForm.id ? "Update rider" : "Add rider"}
                </button>
                {riderForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setRiderForm({ id: "", name: "", phone: "", vehicleNo: "", zones: "", active: true })
                    }
                    className={btnSecondaryLg}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
            <div className="space-y-3">
              {riders.map((rider) => (
                <article key={rider._id} className="rounded-2xl bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-stone-900">{rider.name}</p>
                      <p className="text-sm text-stone-500">
                        {rider.phone}
                        {rider.vehicleNo ? ` · ${rider.vehicleNo}` : ""}
                      </p>
                      <p className="mt-1 text-sm text-stone-500">
                        {(rider.zones || []).length ? rider.zones.join(", ") : "All zones"} ·{" "}
                        {rider.currentLoad || 0} open {rider.currentLoad === 1 ? "drop" : "drops"}
                      </p>
                    </div>
                    <p className="text-sm font-medium">{rider.active ? "Active" : "Inactive"}</p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setRiderForm({
                          id: rider._id,
                          name: rider.name,
                          phone: rider.phone,
                          vehicleNo: rider.vehicleNo || "",
                          zones: (rider.zones || []).join("\n"),
                          active: rider.active,
                        })
                      }
                      className={btnSecondary}
                    >
                      Edit
                    </button>
                    {rider.active && (
                      <button
                        type="button"
                        disabled={busy === `off-${rider._id}`}
                        onClick={() => run(`off-${rider._id}`, "/api/rider/deactivate", { id: rider._id })}
                        className={btnSecondary}
                      >
                        {busy === `off-${rider._id}` && (
                          <Spinner className="h-3.5 w-3.5 border-stone-300 border-t-stone-700" />
                        )}
                        Deactivate
                      </button>
                    )}
                  </div>
                </article>
              ))}
              {!riders.length && <p className="text-sm text-stone-500">No riders yet.</p>}
            </div>
          </div>
        )}

        {tab === "shipments" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                ["all", "Open"],
                ["fleet", "Charu fleet"],
                ["3pl", "Courier"],
                ["closed", "Done"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setChannel(id)}
                  className={pillClass(channel === id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {shipments.map((row) => {
              const shipment = row.shipment || {};
              const key = rowKey(row);
              const fleet = isFleet(shipment);
              const options = ridersFor(row.pincode);
              const canSwitch = !moving.includes(shipment.status) && !shipment.awb;
              return (
                <article key={key} className="rounded-2xl bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-stone-900">{shipment.sellerName || "Store"}</p>
                      <p className="text-sm text-stone-500">
                        {row.customer || "Customer"} · {row.phone}
                      </p>
                      <p className="mt-1 text-sm text-stone-500">
                        {[row.street, row.city, row.pincode].filter(Boolean).join(", ")}
                      </p>
                      <p className="mt-1 text-xs text-stone-400">
                        Order {String(row.orderId).slice(-8).toUpperCase()} · {row.paymentMethod} · ₹
                        {row.amount}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-stone-900">{shipment.status}</p>
                      <p className="text-xs text-stone-500">{channelLabel(shipment)}</p>
                    </div>
                  </div>
                  {shipment.riderName && (
                    <p className="mt-3 text-sm text-stone-700">
                      Rider {shipment.riderName}
                      {shipment.riderPhone ? ` · ${shipment.riderPhone}` : ""}
                    </p>
                  )}
                  {(shipment.awb || shipment.trackingId) && (
                    <p className="mt-1 text-sm text-stone-600">
                      Tracking {shipment.awb || shipment.trackingId}
                    </p>
                  )}
                  {shipment.carrierError && (
                    <p className="mt-2 text-sm text-amber-700">{shipment.carrierError}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {fleet && !moving.includes(shipment.status) && (
                      <>
                        <select
                          className="rounded-lg border border-stone-200 bg-white px-2 py-2 text-sm"
                          value={picks[key] || shipment.riderId || ""}
                          onChange={(event) =>
                            setPicks((data) => ({ ...data, [key]: event.target.value }))
                          }
                        >
                          <option value="">Assign rider</option>
                          {options.map((rider) => (
                            <option key={rider._id} value={rider._id}>
                              {rider.name} · {rider.currentLoad || 0} open
                              {(rider.zones || []).includes(row.pincode) ? " · zone" : ""}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busy === key || !(picks[key] || shipment.riderId)}
                          onClick={() =>
                            run(key, "/api/order/fleet/assign", {
                              orderId: row.orderId,
                              sellerId: shipment.sellerId || "",
                              riderId: picks[key] || shipment.riderId,
                            })
                          }
                          className={btnPrimary}
                        >
                          {busy === key && <Spinner />}
                          Assign
                        </button>
                      </>
                    )}
                    {fleet && ["Order Placed", "Packing"].includes(shipment.status) && (
                      <button
                        type="button"
                        disabled={busy === key}
                        onClick={() =>
                          run(key, "/api/order/fleet/status", {
                            orderId: row.orderId,
                            sellerId: shipment.sellerId || "",
                            status: "Ready to Dispatch",
                          })
                        }
                        className={btnSecondary}
                      >
                        {busy === key && (
                          <Spinner className="h-3.5 w-3.5 border-stone-300 border-t-stone-700" />
                        )}
                        Mark ready
                      </button>
                    )}
                    {fleet && shipment.status === "Ready to Dispatch" && (
                      <button
                        type="button"
                        disabled={busy === key}
                        onClick={() =>
                          run(key, "/api/order/fleet/status", {
                            orderId: row.orderId,
                            sellerId: shipment.sellerId || "",
                            status: "Shipped",
                          })
                        }
                        className={btnSecondary}
                      >
                        {busy === key && (
                          <Spinner className="h-3.5 w-3.5 border-stone-300 border-t-stone-700" />
                        )}
                        Picked up
                      </button>
                    )}
                    {fleet && shipment.status === "Shipped" && (
                      <button
                        type="button"
                        disabled={busy === key}
                        onClick={() =>
                          run(key, "/api/order/fleet/status", {
                            orderId: row.orderId,
                            sellerId: shipment.sellerId || "",
                            status: "Out for delivery",
                          })
                        }
                        className={btnSecondary}
                      >
                        {busy === key && (
                          <Spinner className="h-3.5 w-3.5 border-stone-300 border-t-stone-700" />
                        )}
                        Out for delivery
                      </button>
                    )}
                    {!fleet &&
                      !shipment.awb &&
                      ["Order Placed", "Packing", "Ready to Dispatch"].includes(shipment.status) && (
                        <button
                          type="button"
                          disabled={busy === key}
                          onClick={() =>
                            run(key, "/api/order/book", {
                              orderId: row.orderId,
                              sellerId: shipment.sellerId || "",
                            })
                          }
                          className={btnPrimary}
                        >
                          {busy === key && <Spinner />}
                          Book courier
                        </button>
                      )}
                    {canSwitch && (
                      <button
                        type="button"
                        disabled={busy === key}
                        onClick={() =>
                          run(key, "/api/order/fleet/mode", {
                            orderId: row.orderId,
                            sellerId: shipment.sellerId || "",
                            dispatchMode: fleet ? "3pl" : "fleet",
                          })
                        }
                        className={btnSecondary}
                      >
                        {busy === key && (
                          <Spinner className="h-3.5 w-3.5 border-stone-300 border-t-stone-700" />
                        )}
                        {fleet ? "Send with courier" : "Use Charu fleet"}
                      </button>
                    )}
                  </div>
                  {fleet && shipment.status === "Out for delivery" && (
                    <form
                      className="mt-3 flex gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        run(key, "/api/order/fleet/deliver", {
                          orderId: row.orderId,
                          sellerId: shipment.sellerId || "",
                          otp: otps[key] || "",
                        });
                      }}
                    >
                      <input
                        className={inputClass}
                        placeholder="Customer OTP"
                        value={otps[key] || ""}
                        onChange={(event) =>
                          setOtps((data) => ({ ...data, [key]: event.target.value }))
                        }
                      />
                      <button
                        type="submit"
                        disabled={busy === key}
                        className={btnPrimaryLg}
                      >
                        {busy === key && <Spinner />}
                        Delivered
                      </button>
                    </form>
                  )}
                </article>
              );
            })}
            {!shipments.length && (
              <p className="text-sm text-stone-500">No shipments in this view.</p>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default Logistic;
