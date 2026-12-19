import http from "../api/http";
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { Eye, EyeOff, Lock, Mail, Truck } from "lucide-react";

const inputClass =
  "w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none transition hover:border-stone-300 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/5";

const statusTone = {
  "Order Placed": "bg-stone-100 text-stone-600",
  Packing: "bg-amber-50 text-amber-800",
  "Ready to Dispatch": "bg-orange-50 text-orange-800",
  Shipped: "bg-sky-50 text-sky-800",
  "Out for delivery": "bg-violet-50 text-violet-800",
  Delivered: "bg-emerald-50 text-emerald-800",
  Cancelled: "bg-red-50 text-red-700",
};

const cardClass =
  "rounded-2xl bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md";

const btnPrimary =
  "btn btn-primary btn-sm bg-stone-900 shadow-sm hover:scale-[1.02] hover:shadow-md active:scale-[0.97] disabled:hover:scale-100 disabled:active:scale-100";

const btnPrimaryLg =
  "btn btn-primary rounded-xl bg-stone-900 px-4 py-2.5 shadow-sm hover:scale-[1.02] hover:shadow-md active:scale-[0.97] disabled:hover:scale-100 disabled:active:scale-100";

const btnSecondary =
  "btn btn-secondary btn-sm border-stone-200 text-stone-700 hover:border-stone-400 hover:scale-[1.02] active:scale-[0.97] active:bg-stone-100 disabled:hover:scale-100 disabled:active:scale-100";

const btnSecondaryLg =
  "btn btn-secondary rounded-xl border-stone-200 px-4 py-2.5 text-stone-700 hover:border-stone-400 hover:scale-[1.02] active:scale-[0.97] active:bg-stone-100 disabled:hover:scale-100 disabled:active:scale-100";

const pillClass = (active) =>
  `btn btn-pill px-3 py-1.5 text-sm ${
    active
      ? "bg-stone-900 text-white shadow-sm scale-[1.02] hover:bg-black"
      : "border border-stone-200 bg-white text-stone-600 hover:border-stone-400 hover:bg-stone-50 hover:scale-[1.02] active:scale-[0.97] active:bg-stone-100"
  }`;

const tabClass = (active) =>
  `btn btn-pill px-4 py-2 text-sm ${
    active
      ? "bg-stone-900 text-white shadow-sm scale-[1.02] hover:bg-black"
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
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [tab, setTab] = useState("shipments");
  const [rows, setRows] = useState([]);
  const [riders, setRiders] = useState([]);
  const [fleetEnabled, setFleetEnabled] = useState(false);
  const [pins, setPins] = useState("");
  const [channel, setChannel] = useState("all");
  const [busy, setBusy] = useState("");
  const [booting, setBooting] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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

  const load = async (manual = false) => {
    if (manual) setRefreshing(true);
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
    } finally {
      setBooting(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!token) {
      setBooting(true);
      return;
    }
    load();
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

  const stats = useMemo(() => {
    const open = rows.filter((row) => {
      const shipment = row.shipment || {};
      return shipment.shippingMode !== "own" && !["Delivered", "Cancelled"].includes(shipment.status);
    });
    return {
      open: open.length,
      fleet: open.filter((row) => isFleet(row.shipment)).length,
      courier: open.filter((row) => !isFleet(row.shipment)).length,
      riders: riders.filter((rider) => rider.active).length,
    };
  }, [rows, riders]);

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
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#1C1917] px-4 py-10 text-[#1C1917]">
        <div className="pointer-events-none absolute -left-20 top-8 h-72 w-72 rounded-full bg-[#7A3030]/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-white/5 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.1] [background-image:linear-gradient(rgba(244,240,234,0.28)_1px,transparent_1px),linear-gradient(90deg,rgba(244,240,234,0.28)_1px,transparent_1px)] [background-size:30px_30px]" />

        <div className="relative grid w-full max-w-4xl overflow-hidden rounded-[28px] border border-white/10 bg-[#FBF9F6] shadow-[0_30px_80px_rgba(0,0,0,0.35)] transition duration-300 hover:shadow-[0_34px_90px_rgba(0,0,0,0.42)] md:grid-cols-2">
          <aside className="hidden flex-col justify-between bg-[#1C1917] px-10 py-12 text-[#F4F0EA] md:flex">
            <div>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F0EA] text-[#1C1917] transition duration-300 hover:scale-105">
                <Truck size={26} strokeWidth={1.75} />
              </div>
              <p className="mt-8 text-[11px] uppercase tracking-[0.28em] text-[#C9BFB3]">
                Charu Store
              </p>
              <h1 className="prata-regular mt-3 text-4xl leading-tight text-white">Logistics</h1>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#C9BFB3]">
                Riders, local zones, and shipment assignment. This page is separate from the store and the admin dashboard.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-[#F4F0EA] transition hover:bg-white/10">
              Staff access for dispatch and rider operations
            </div>
          </aside>

          <div className="px-6 py-8 sm:px-10 sm:py-10">
            <div className="mb-6 flex items-center gap-3 md:hidden">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1C1917] text-[#F4F0EA]">
                <Truck size={22} strokeWidth={1.75} />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#8A8178]">Charu Store</p>
                <p className="font-semibold">Logistics</p>
              </div>
            </div>

            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7A3030]">
              Dispatch login
            </p>
            <h2 className="prata-regular mt-2 text-3xl">Open logistics</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#8A8178]">
              Sign in to assign riders, book couriers, and update shipment status.
            </p>

            <form onSubmit={signIn} className="mt-8 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A8178]">
                  Email
                </span>
                <div className="group relative">
                  <Mail
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A8178] transition group-focus-within:text-[#1C1917]"
                  />
                  <input
                    className="w-full rounded-2xl border border-[#E6DFD6] bg-white py-3.5 pl-11 pr-4 text-sm outline-none transition duration-200 hover:border-[#C9BFB3] focus:border-[#1C1917] focus:shadow-[0_0_0_4px_rgba(28,25,23,0.06)]"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A8178]">
                  Password
                </span>
                <div className="group relative">
                  <Lock
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A8178] transition group-focus-within:text-[#1C1917]"
                  />
                  <input
                    className="w-full rounded-2xl border border-[#E6DFD6] bg-white py-3.5 pl-11 pr-11 text-sm outline-none transition duration-200 hover:border-[#C9BFB3] focus:border-[#1C1917] focus:shadow-[0_0_0_4px_rgba(28,25,23,0.06)]"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((open) => !open)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#8A8178] transition hover:bg-[#F4F0EA] hover:text-[#1C1917]"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
              <button
                type="submit"
                disabled={signingIn}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1C1917] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-black hover:shadow-lg active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
              >
                {signingIn && <Spinner />}
                {signingIn ? "Signing in…" : "Open logistics"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100 text-stone-800">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-stone-400">Charu Store</p>
            <h1 className="text-xl font-semibold text-stone-900">Logistics</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={refreshing || booting}
              onClick={() => load(true)}
              className={btnSecondary}
            >
              {refreshing && (
                <Spinner className="h-3.5 w-3.5 border-stone-300 border-t-stone-700" />
              )}
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>
            <button
              type="button"
              onClick={() => setToken("")}
              className={btnSecondary}
            >
              Sign out
            </button>
          </div>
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
        {!booting ? (
          <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Open", stats.open],
              ["Charu fleet", stats.fleet],
              ["Courier", stats.courier],
              ["Active riders", stats.riders],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <p className="text-[11px] font-medium uppercase tracking-wide text-stone-400">{label}</p>
                <p className="mt-1 text-2xl font-semibold text-stone-900">{value}</p>
              </div>
            ))}
          </div>
        ) : null}
        {booting ? (
          <div className="space-y-3" role="status">
            <div className="flex items-center gap-2 text-sm text-stone-500">
              <Spinner className="h-4 w-4 border-stone-300 border-t-stone-800" />
              Loading logistics
            </div>
            {[0, 1, 2].map((item) => (
              <div key={item} className="animate-pulse rounded-2xl bg-white p-4 shadow-sm">
                <div className="h-4 w-40 rounded bg-stone-100" />
                <div className="mt-3 h-3 w-64 rounded bg-stone-100" />
                <div className="mt-2 h-3 w-48 rounded bg-stone-100" />
                <div className="mt-4 h-8 w-28 rounded-lg bg-stone-100" />
              </div>
            ))}
          </div>
        ) : (
        <>
        {tab === "zones" && (
          <section className="rounded-2xl bg-white p-5 shadow-sm transition hover:shadow-md">
            <h2 className="text-lg font-medium text-stone-900">Local fleet zones</h2>
            <p className="mt-1 text-sm text-stone-500">
              Pincodes in this list default to Charu riders. Every other pincode stays on iThink or the active courier. You can still switch a shipment before pickup.
            </p>
            <label className="mt-4 flex cursor-pointer items-center gap-2 rounded-xl px-1 py-1 text-sm transition hover:bg-stone-50">
              <input
                type="checkbox"
                checked={fleetEnabled}
                onChange={(event) => setFleetEnabled(event.target.checked)}
                className="h-4 w-4 rounded border-stone-300 accent-stone-900"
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
            <form onSubmit={saveRider} className="rounded-2xl bg-white p-5 shadow-sm transition hover:shadow-md">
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
                <label className="flex cursor-pointer items-center gap-2 rounded-xl px-1 py-1 text-sm transition hover:bg-stone-50">
                  <input
                    type="checkbox"
                    checked={riderForm.active}
                    onChange={(event) =>
                      setRiderForm((form) => ({ ...form, active: event.target.checked }))
                    }
                    className="h-4 w-4 rounded border-stone-300 accent-stone-900"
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
                <article key={rider._id} className={cardClass}>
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
                    <p className={`rounded-full px-2.5 py-1 text-xs font-medium ${rider.active ? "bg-emerald-50 text-emerald-800" : "bg-stone-100 text-stone-500"}`}>
                      {rider.active ? "Active" : "Inactive"}
                    </p>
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
              {!riders.length && (
                <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-stone-500 shadow-sm">
                  No riders yet. Add the first rider from the form.
                </p>
              )}
            </div>
          </div>
        )}

        {tab === "shipments" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                ["all", "Open", stats.open],
                ["fleet", "Charu fleet", stats.fleet],
                ["3pl", "Courier", stats.courier],
                ["closed", "Done", rows.filter((row) => {
                  const shipment = row.shipment || {};
                  return shipment.shippingMode !== "own" && ["Delivered", "Cancelled"].includes(shipment.status);
                }).length],
              ].map(([id, label, count]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setChannel(id)}
                  className={pillClass(channel === id)}
                >
                  {label}
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${channel === id ? "bg-white/15" : "bg-stone-100 text-stone-500"}`}>
                    {count}
                  </span>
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
                <article key={key} className={cardClass}>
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
                      <p className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusTone[shipment.status] || "bg-stone-100 text-stone-600"}`}>
                        {shipment.status}
                      </p>
                      <p className="mt-1 text-xs text-stone-500">{channelLabel(shipment)}</p>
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
                          className="rounded-lg border border-stone-200 bg-white px-2 py-2 text-sm transition hover:border-stone-400 focus:border-stone-500 focus:outline-none"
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
              <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-stone-500 shadow-sm">
                No shipments in this view.
              </p>
            )}
          </div>
        )}
        </>
        )}
      </main>
    </div>
  );
};

export default Logistic;
