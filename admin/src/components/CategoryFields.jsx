import { useEffect, useMemo, useState } from "react";
import http from "../api/http";
import { toast } from "react-hot-toast";
import { SIZE_TYPES, resolveSizeType } from "../utils/sizes";

const activeRows = (rows = []) => rows.filter((item) => item.active !== false);

const firstActiveSub = (category) =>
  activeRows(category?.subCategories || [])[0] || null;

const CategoryFields = ({
  token,
  category,
  subCategory,
  onChange,
  selectClass,
  labelClass,
  keepCurrent = false,
}) => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newSub, setNewSub] = useState("");
  const [sizeType, setSizeType] = useState("apparel");
  const [savingSub, setSavingSub] = useState(false);

  const loadCategories = async () => {
    setLoading(true);
    setError("");
    try {
      let rows = [];
      try {
        const adminResponse = await http.get("/api/category/admin", {
          headers: { token },
        });
        if (adminResponse.data.success) {
          rows = adminResponse.data.categories || [];
        }
      } catch {
        rows = [];
      }

      if (!rows.length) {
        const publicResponse = await http.get("/api/category/list");
        if (publicResponse.data.success) {
          rows = publicResponse.data.categories || [];
        } else {
          throw new Error(publicResponse.data.message || "Could not load categories");
        }
      }

      setCategories(rows);
      return rows;
    } catch (loadError) {
      const message =
        loadError.response?.data?.message ||
        loadError.message ||
        "Could not load categories";
      setError(message);
      toast.error(message);
      return [];
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    loadCategories().then((rows) => {
      if (cancelled || !rows.length) return;
      const visible = activeRows(rows);
      const current = visible.find((item) => item.name === category) ||
        rows.find((item) => item.name === category);
      if (keepCurrent && category) {
        const currentSub =
          activeRows(current?.subCategories || []).find(
            (item) => item.name === subCategory,
          ) || (subCategory ? { name: subCategory, sizeType: "apparel" } : firstActiveSub(current));
        onChange({
          category,
          subCategory: currentSub?.name || subCategory || "",
          sizeType: resolveSizeType(currentSub?.sizeType, currentSub?.name || subCategory),
          categories: rows,
        });
        return;
      }
      const nextCategory = current || visible[0];
      const nextSub = firstActiveSub(nextCategory);
      onChange({
        category: nextCategory?.name || "",
        subCategory: nextSub?.name || "",
        sizeType: resolveSizeType(nextSub?.sizeType, nextSub?.name),
        categories: rows,
      });
    });
    return () => {
      cancelled = true;
    };
    // Load once per token. Parent owns the selected values after that.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const visibleCategories = useMemo(() => {
    const rows = activeRows(categories);
    if (keepCurrent && category && !rows.some((item) => item.name === category)) {
      return [
        ...rows,
        {
          _id: "current",
          name: category,
          active: true,
          subCategories: subCategory
            ? [{ name: subCategory, active: true, sizeType: "apparel" }]
            : [],
        },
      ];
    }
    return rows;
  }, [categories, category, keepCurrent, subCategory]);

  const selectedCategory =
    visibleCategories.find((item) => item.name === category) ||
    categories.find((item) => item.name === category);
  const visibleSubs = activeRows(selectedCategory?.subCategories || []);
  const subOptions =
    keepCurrent &&
    subCategory &&
    !visibleSubs.some((item) => item.name === subCategory)
      ? [...visibleSubs, { name: subCategory, active: true, sizeType: "apparel" }]
      : visibleSubs;

  const emit = (nextCategory, nextSubName, rows = categories) => {
    const selected =
      rows.find((item) => item.name === nextCategory) ||
      visibleCategories.find((item) => item.name === nextCategory);
    const nextSub =
      activeRows(selected?.subCategories || []).find((item) => item.name === nextSubName) ||
      firstActiveSub(selected);
    onChange({
      category: nextCategory,
      subCategory: nextSubName || nextSub?.name || "",
      sizeType: resolveSizeType(nextSub?.sizeType, nextSub?.name || nextSubName),
      categories: rows,
    });
  };

  const addSubCategory = async () => {
    const name = newSub.trim();
    if (!selectedCategory?._id || selectedCategory._id === "current") {
      toast.error("Choose a category first");
      return;
    }
    if (!name) {
      toast.error("Enter a subcategory name");
      return;
    }
    setSavingSub(true);
    try {
      const response = await http.post(
        "/api/category/subcategory",
        {
          categoryId: selectedCategory._id,
          name,
          sizeType,
        },
        { headers: { token } },
      );
      if (!response.data.success) {
        toast.error(response.data.message || "Could not add subcategory");
        return;
      }
      toast.success(response.data.message || "Subcategory added");
      setNewSub("");
      const rows = await loadCategories();
      emit(category, name, rows);
    } catch (saveError) {
      toast.error(saveError.response?.data?.message || "Could not add subcategory");
    } finally {
      setSavingSub(false);
    }
  };

  return (
    <>
      <div>
        <label className={labelClass} htmlFor="category">
          Category
        </label>
        <select
          id="category"
          className={selectClass}
          value={category}
          disabled={loading || !visibleCategories.length}
          onChange={(event) => emit(event.target.value, "")}
        >
          <option value="">
            {loading
              ? "Loading categories..."
              : visibleCategories.length
                ? "Select category"
                : "No categories found"}
          </option>
          {visibleCategories.map((item) => (
            <option key={item._id || item.name} value={item.name}>
              {item.name}
            </option>
          ))}
        </select>
        {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
      </div>

      <div>
        <label className={labelClass} htmlFor="subCategory">
          Sub Category
        </label>
        <select
          id="subCategory"
          className={selectClass}
          value={subCategory}
          disabled={loading || !category}
          onChange={(event) => emit(category, event.target.value)}
        >
          <option value="">
            {!category
              ? "Select category first"
              : subOptions.length
                ? "Select subcategory"
                : "No subcategory yet"}
          </option>
          {subOptions.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      {category && !subOptions.length && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 sm:col-span-2">
          <p className="text-xs text-amber-900">
            This category has no subcategory. Add one here to continue.
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_160px_auto]">
            <input
              className={selectClass}
              placeholder="New subcategory, e.g. Sneakers"
              value={newSub}
              onChange={(event) => setNewSub(event.target.value)}
            />
            <select
              className={selectClass}
              value={sizeType}
              onChange={(event) => setSizeType(event.target.value)}
            >
              {SIZE_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={savingSub}
              onClick={addSubCategory}
              className="btn btn-secondary whitespace-nowrap px-3 py-2 text-xs"
            >
              {savingSub ? "Adding..." : "Add subcategory"}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default CategoryFields;
