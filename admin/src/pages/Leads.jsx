import axios from "axios";
import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { backendUrl, currency } from "../App";

const filters = [
  { id: "all", label: "All" },
  { id: "guest", label: "Bina login" },
  { id: "cart", label: "Cart chhoda" },
];

const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

const formatTime = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const Leads = ({ token }) => {
  const [date, setDate] = useState(today);
  const [kind, setKind] = useState("all");
  const [summary, setSummary] = useState(null);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        setLoading(true);
        const response = await axios.get(backendUrl + "/api/lead/admin", {
          headers: { token },
          params: { date, kind },
        });
        if (ignore) return;
        if (!response.data.success) {
          toast.error(response.data.message || "Could not load leads");
          return;
        }
        setSummary(response.data.summary);
        setLeads(response.data.leads || []);
      } catch (error) {
        if (!ignore) toast.error(error.response?.data?.message || "Could not load leads");
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    load();
    return () => {
      ignore = true;
    };
  }, [token, date, kind]);

  const cards = [
    { label: "Today's leads", value: summary?.total ?? "—" },
    { label: "Without login", value: summary?.withoutLogin ?? "—" },
    { label: "Left a cart", value: summary?.leftCart ?? "—" },
    { label: "WhatsApp ready", value: summary?.whatsappReady ?? "—" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Daily leads</h1>
        <p className="mt-1 text-sm text-gray-500">
          Customers who left without logging in, or added products and did not
          order. Open WhatsApp to send that day's reminder. A number appears
          when they save it, or when their account already has a phone.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
              {card.label}
            </p>
            <p className="mt-2 text-xl font-semibold text-gray-900">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm"
        />
        <div className="flex flex-wrap gap-2">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setKind(item.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                kind === item.id
                  ? "bg-slate-900 text-white"
                  : "bg-white text-gray-600 border border-gray-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-4 py-3">
          <p className="text-sm font-semibold text-gray-800">
            {loading ? "Loading..." : `${leads.length} customers`}
          </p>
        </div>
        {!loading && leads.length === 0 ? (
          <p className="px-4 py-10 text-sm text-gray-500">
            Is din koi aisa customer nahi hai. Cart mein item daalne ya WhatsApp
            number save karne ke baad yahan dikhega.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Cart</th>
                  <th className="px-4 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead._id} className="border-t border-gray-100 align-top">
                    <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                      {formatTime(lead.lastSeenAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{lead.name || "Name nahi diya"}</p>
                      <p className="text-gray-500">{lead.phone || "Number nahi diya"}</p>
                      {lead.email ? <p className="text-xs text-gray-400">{lead.email}</p> : null}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{lead.label}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {lead.itemCount > 0 ? (
                        <>
                          <p>
                            {lead.itemCount} items · {currency}
                            {Number(lead.subtotal || 0).toLocaleString("en-IN")}
                          </p>
                          <p className="mt-1 text-xs text-gray-400">
                            {(lead.items || [])
                              .map((item) => {
                                const variant = [item.color, item.size].filter(Boolean).join(" / ");
                                return `${item.name}${variant ? ` (${variant})` : ""} x${item.quantity}`;
                              })
                              .join(", ")}
                          </p>
                        </>
                      ) : (
                        "Cart khali"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {lead.whatsapp ? (
                        <a
                          href={lead.whatsapp}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
                        >
                          WhatsApp
                        </a>
                      ) : (
                        <span className="text-xs text-gray-400">No number</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default Leads;
