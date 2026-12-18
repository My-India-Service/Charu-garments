import http from "../api/http";
import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import EditProductModal from "../components/EditProductModal"
import { PageLoader } from "../components/Loader";

const List = ({ token }) => {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmId, setConfirmId] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchList = async () => {
    try {
      const response = await http.get("/api/product/admin-list", {
        headers: { token },
      });
      if (response.data.success) {
        setList(response.data.products);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error(error);
      toast.error("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchList();
  }, []);

  // ── Delete ─────────────────────────────────────────────────────────────────
  const removeProduct = async (id) => {
    try {
      const response = await http.post(
        "/api/product/remove",
        { id },
        { headers: { token } },
      );
      if (response.data.success) {
        toast.success(response.data.message);
        await fetchList();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error(error);
      toast.error("Something went wrong");
    } finally {
      setConfirmId(null);
    }
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
  };

  const toggleActive = async (product) => {
    try {
      const response = await http.post(
        "/api/product/status",
        { id: product._id, active: product.active === false },
        { headers: { token } },
      );
      if (response.data.success) {
        toast.success(response.data.message);
        await fetchList();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error(error);
      toast.error("Could not update product");
    }
  };

  const toggleBestseller = async (product) => {
    try {
      const response = await http.post(
        "/api/product/bestseller",
        { id: product._id },
        { headers: { token } },
      );
      if (response.data.success) {
        toast.success(response.data.message);
        await fetchList();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error(error);
      toast.error("Could not update bestseller");
    }
  };

  const toggleNewArrival = async (product) => {
    try {
      const response = await http.post(
        "/api/product/new-arrival",
        { id: product._id },
        { headers: { token } },
      );
      if (response.data.success) {
        toast.success(response.data.message);
        await fetchList();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error(error);
      toast.error("Could not update new arrival");
    }
  };

  const visible = list.filter((item) => {
    const term = query.trim().toLowerCase();
    const matchesQuery =
      !term ||
      item.name.toLowerCase().includes(term) ||
      item.category.toLowerCase().includes(term);
    const enabled = item.active !== false;
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && enabled) ||
      (statusFilter === "disabled" && !enabled);
    return matchesQuery && matchesStatus;
  });

  const pendingItem = list.find((p) => p._id === confirmId);

  return (
    <div className="w-full px-2 sm:px-4">
      {/* Page Title */}
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-gray-700 tracking-wide">
          All Products
        </h2>
        <p className="text-xs text-gray-400 mt-0.5">
          {visible.length} of {list.length} item{list.length !== 1 ? "s" : ""}
        </p>
      </div>

      <div className="mb-4 flex flex-col sm:flex-row gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name or category"
          className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm transition hover:border-gray-300 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/5"
        />
        <div className="flex gap-2">
          {[
            ["all", "All"],
            ["active", "Enabled"],
            ["disabled", "Disabled"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`btn btn-sm border ${
                statusFilter === key
                  ? "bg-gray-900 text-white border-gray-900 hover:bg-black"
                  : "bg-white text-gray-500 border-gray-200 hover:bg-gray-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-gray-200 overflow-hidden shadow-sm bg-white">
        {/* Header — desktop */}
        <div className="hidden md:grid grid-cols-[72px_1fr_100px_72px_auto] items-center px-4 py-3 bg-gray-50 border-b border-gray-200">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Image
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Name
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Category
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Price
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 text-center">
            Actions
          </span>
        </div>

        {loading ? (
          <PageLoader label="Loading products" />
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <svg
              className="w-10 h-10 mb-3 text-gray-300"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0H4"
              />
            </svg>
            <p className="text-sm font-medium">No products yet</p>
            <p className="text-xs mt-1 text-gray-300">
              Add a product to see it here
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {visible.map((item, index) => (
              <div
                key={index}
                className="grid items-center gap-3 px-4 py-3 grid-cols-[56px_1fr] sm:grid-cols-[56px_1fr_auto] md:grid-cols-[72px_1fr_100px_72px_auto] hover:bg-gray-50/60 transition-colors duration-150"
              >
                {/* Thumbnail */}
                <div className="w-12 h-12 md:w-14 md:h-14 rounded-lg overflow-hidden border border-gray-100 bg-gray-50 flex-shrink-0">
                  <img
                    className="w-full h-full object-cover"
                    src={item.image[0]}
                    alt={item.name}
                  />
                </div>

                {/* Name + mobile meta */}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">
                    {item.name}
                  </p>
                  {(item.colors || []).length > 0 && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {item.colors.map((color) => (
                        <span
                          key={color.name}
                          className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-600"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-black/10"
                            style={{ background: color.hex || "#1C1917" }}
                          />
                          {color.name}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-0.5">
                    <span
                      className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${
                        item.active === false
                          ? "bg-red-50 text-red-600"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {item.active === false ? "Disabled" : "Live"}
                    </span>
                    {item.bestseller && (
                      <span className="text-[10px] font-medium rounded-full px-2 py-0.5 bg-amber-50 text-amber-700">
                        Bestseller
                      </span>
                    )}
                    {item.newArrival && (
                      <span className="text-[10px] font-medium rounded-full px-2 py-0.5 bg-sky-50 text-sky-700">
                        New Arrival
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 md:hidden">
                    <span className="text-xs text-gray-500 bg-gray-100 rounded-full px-2 py-0.5">
                      {item.category}
                    </span>
                    <span className="text-xs font-semibold text-gray-600">
                      ₹{item.price}
                      {Number(item.mrp) > Number(item.price) ? ` · ${Math.round(((item.mrp - item.price) / item.mrp) * 100)}% off` : ""}
                    </span>
                  </div>
                </div>

                {/* Category — desktop */}
                <p className="hidden md:block text-sm text-gray-500">
                  <span className="bg-gray-100 text-gray-600 rounded-full px-2.5 py-0.5 text-xs font-medium">
                    {item.category}
                  </span>
                </p>

                {/* Price — desktop */}
                <p className="hidden md:block text-sm font-semibold text-gray-700">
                  ₹{item.price}
                  {Number(item.mrp) > Number(item.price) && (
                    <span className="ml-2 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                      {Math.round(((item.mrp - item.price) / item.mrp) * 100)}% OFF
                    </span>
                  )}
                  {Number(item.offerQty) >= 2 && Number(item.offerPrice) > 0 && (
                    <span className="ml-2 text-[10px] font-medium text-amber-700">
                      {item.offerQty} @ ₹{item.offerPrice}
                    </span>
                  )}
                </p>

                {/* Actions */}
                <div className="flex justify-end md:justify-end gap-2 col-span-2 sm:col-span-1">
                  <button
                    onClick={() => toggleActive(item)}
                    className={`btn h-9 border px-2.5 text-[11px] ${
                      item.active === false
                        ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        : "border-gray-200 text-gray-500 hover:bg-gray-50"
                    }`}
                  >
                    {item.active === false ? "Enable" : "Disable"}
                  </button>
                  <button
                    onClick={() => toggleBestseller(item)}
                    aria-label="Toggle bestseller"
                    title="Bestseller"
                    className={`btn flex h-9 w-9 items-center justify-center border p-0 ${
                      item.bestseller
                        ? "border-amber-200 bg-amber-50 text-amber-600"
                        : "border-gray-200 text-gray-400 hover:bg-gray-50"
                    }`}
                  >
                    ★
                  </button>
                  <button
                    onClick={() => toggleNewArrival(item)}
                    aria-label="Toggle new arrival"
                    title="New Arrival"
                    className={`btn flex h-9 w-9 items-center justify-center border p-0 text-xs font-semibold ${
                      item.newArrival
                        ? "border-sky-200 bg-sky-50 text-sky-600"
                        : "border-gray-200 text-gray-400 hover:bg-gray-50"
                    }`}
                  >
                    N
                  </button>
                  <button
                    onClick={() => handleEdit(item)}
                    aria-label={`Edit ${item.name}`}
                    className="btn flex h-9 w-9 items-center justify-center border border-gray-200 p-0 text-gray-500 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                  >
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5M16.5 3.5a2.121 2.121 0 113 3L12 14l-4 1 1-4 7.5-7.5z"
                      />
                    </svg>
                  </button>
                  <button
                    onClick={() => setConfirmId(item._id)}
                    aria-label={`Delete ${item.name}`}
                    className="btn flex h-9 w-9 items-center justify-center border border-gray-200 p-0 text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          token={token}
          onClose={() => setEditingProduct(null)}
          fetchList={fetchList}
        />
      )}

      {/* Confirm Delete Modal */}
      {confirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setConfirmId(null)}
          />
          <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 flex flex-col gap-4">
            <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto">
              <svg
                className="w-6 h-6 text-red-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </div>
            <div className="text-center">
              <h3 className="text-base font-semibold text-gray-800">
                Delete product?
              </h3>
              {pendingItem && (
                <p className="text-sm text-gray-500 mt-1">
                  <span className="font-medium text-gray-700">
                    "{pendingItem.name}"
                  </span>{" "}
                  will be permanently removed.
                </p>
              )}
            </div>
            <div className="flex gap-3 mt-1">
              <button
                onClick={() => setConfirmId(null)}
                className="btn btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                onClick={() => removeProduct(confirmId)}
                className="btn flex-1 rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600 active:scale-[0.98]"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default List;
