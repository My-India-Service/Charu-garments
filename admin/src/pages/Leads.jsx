import http from "../api/http";
import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { currency } from "../App";
import { PageLoader } from "../components/Loader";

const filters = [
  { id: "all", label: "All carts" },
  { id: "user", label: "Logged in" },
  { id: "guest", label: "Guest" },
];

const formatWhen = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const productLine = (item) => {
  const variant = [item.color, item.size].filter(Boolean).join(" / ");
  return `${item.name}${variant ? ` (${variant})` : ""} × ${item.quantity}`;
};

const Leads = ({ token }) => {
  const [kind, setKind] = useState("all");
  const [summary, setSummary] = useState(null);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        setLoading(true);
        const response = await http.get("/api/lead/admin", {
          headers: { token },
          params: { kind },
        });
        if (ignore) return;
        if (!response.data.success) {
          toast.error(response.data.message || "Could not load carts");
          return;
        }
        setSummary(response.data.summary);
        setLeads(response.data.leads || []);
      } catch (error) {
        if (!ignore) toast.error(error.response?.data?.message || "Could not load carts");
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    load();
    return () => {
      ignore = true;
    };
  }, [token, kind]);

  const cards = [
    { label: "Carts with items", value: summary?.carts ?? "—" },
    { label: "Logged-in users", value: summary?.loggedIn ?? "—" },
    { label: "Guests", value: summary?.guests ?? "—" },
    { label: "Pieces sitting", value: summary?.pieces ?? "—" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Open carts</h1>
        <p className="mt-1 text-sm text-gray-500">
          Kis user ke cart mein kaun se products abhi pade hain. Order complete
          hote hi yeh list se hat jaata hai.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
              {card.label}
            </p>
            <p className="mt-2 text-xl font-semibold text-gray-900">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setKind(item.id)}
            className={`btn btn-sm btn-pill ${
              kind === item.id
                ? "bg-slate-900 text-white hover:bg-black"
                : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition duration-200 hover:shadow-md">
        <div className="border-b border-gray-100 px-4 py-3">
          <p className="text-sm font-semibold text-gray-800">
            {loading ? "Loading..." : `${leads.length} carts`}
          </p>
        </div>
        {loading ? (
          <PageLoader label="Loading carts" />
        ) : leads.length === 0 ? (
          <p className="px-4 py-10 text-sm text-gray-500">
            Abhi kisi ke cart mein product nahi pada.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Updated</th>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Products in cart</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead._id} className="border-t border-gray-100 align-top transition-colors hover:bg-gray-50">
                    <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                      {formatWhen(lead.lastSeenAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">
                        {lead.name || (lead.loggedIn ? "User" : "Guest")}
                      </p>
                      <p className="text-xs text-gray-500">{lead.email || lead.label}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      <ul className="space-y-1">
                        {(lead.items || []).map((item, index) => (
                          <li key={`${item.productId}-${index}`}>{productLine(item)}</li>
                        ))}
                      </ul>
                      <p className="mt-2 text-xs text-gray-400">
                        {lead.itemCount} items · {currency}
                        {Number(lead.subtotal || 0).toLocaleString("en-IN")}
                      </p>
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
