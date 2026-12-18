import { useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { ShopContext } from "../context/ShopContext";
import { pickCategoryIcon } from "../utils/categoryIcons";

const fallbackCategories = ["Men", "Women", "Kids"].map((name) => ({
  name,
  subCategories: [
    { name: "Topwear" },
    { name: "Bottomwear" },
    { name: "Winterwear" },
  ],
}));

const shopPath = (category, subCategory) => {
  const query = new URLSearchParams();
  if (category) query.set("category", category);
  if (subCategory) query.set("subCategory", subCategory);
  const text = query.toString();
  return text ? `/collection?${text}` : "/collection";
};

const buildTiles = (categories) => {
  const tiles = [];
  categories.forEach((category) => {
    const subs = (category.subCategories || []).filter((sub) => sub?.name);
    if (!subs.length) {
      tiles.push({
        id: category.name,
        label: category.name,
        to: shopPath(category.name),
        Icon: pickCategoryIcon(category.name),
      });
      return;
    }
    tiles.push({
      id: `${category.name}-all`,
      label: category.name,
      to: shopPath(category.name),
      Icon: pickCategoryIcon(category.name),
    });
    subs.forEach((sub) => {
      tiles.push({
        id: `${category.name}-${sub.name}`,
        label: sub.name,
        hint: category.name,
        to: shopPath(category.name, sub.name),
        Icon: pickCategoryIcon(sub.name),
      });
    });
  });
  return tiles;
};

/**
 * @param {{ limit?: number, showViewAll?: boolean, title?: string, subtitle?: string }} props
 */
const CategoryGrid = ({
  limit,
  showViewAll = true,
  title = "Browse by category",
  subtitle = "Shop every style across Men, Women, Kids and more",
}) => {
  const { categories: loaded } = useContext(ShopContext);
  const categories = loaded?.length ? loaded : fallbackCategories;

  const tiles = useMemo(() => buildTiles(categories), [categories]);
  const visible = typeof limit === "number" ? tiles.slice(0, limit) : tiles;

  if (!visible.length) return null;

  return (
    <section className="my-10 sm:my-14">
      <div className="mb-6 text-center sm:mb-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.32em] text-[#8A8178]">
          Shop
        </p>
        <h2 className="prata-regular mt-1 text-2xl text-[#1C1917] sm:text-3xl">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-2 text-xs text-[#8A8178] sm:text-sm">{subtitle}</p>
        ) : null}
        <span className="mx-auto mt-3 block h-px w-12 bg-[#7A3030]" />
      </div>

      <div className="grid grid-cols-4 gap-x-2 gap-y-3 sm:gap-x-3 sm:gap-y-4 md:grid-cols-6 lg:grid-cols-8">
        {visible.map(({ id, label, hint, to, Icon }) => (
          <Link
            key={id}
            to={to}
            className="group flex flex-col items-center gap-2 rounded-2xl px-1 py-3 text-center transition-all duration-200 hover:-translate-y-1 hover:bg-white/80 hover:shadow-[0_10px_24px_rgba(28,25,23,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A3030]/35 active:translate-y-0 active:scale-[0.98]"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-[0_1px_3px_rgba(28,25,23,0.08)] ring-1 ring-[#E6DFD6] transition-all duration-200 group-hover:scale-110 group-hover:bg-[#7A3030] group-hover:shadow-[0_10px_22px_rgba(122,48,48,0.28)] group-hover:ring-[#7A3030] group-active:scale-95 sm:h-16 sm:w-16">
              <Icon
                className="h-[22px] w-[22px] text-[#3F3832] transition-all duration-200 group-hover:scale-110 group-hover:text-[#F4F0EA] sm:h-6 sm:w-6"
                strokeWidth={1.5}
              />
            </span>
            <span className="max-w-[4.75rem] text-[11px] leading-tight text-[#3F3832] transition-colors duration-200 group-hover:font-medium group-hover:text-[#7A3030] sm:max-w-[5.5rem] sm:text-xs">
              {label}
              <span className="mt-0.5 block min-h-[12px] text-[9px] text-[#8A8178] transition-colors duration-200 group-hover:text-[#7A3030] sm:text-[10px]">
                {hint || "Shop now"}
              </span>
            </span>
          </Link>
        ))}
      </div>

      {showViewAll ? (
        <div className="mt-7 flex justify-center sm:mt-8">
          <Link
            to="/categories"
            className="group inline-flex items-center gap-1 rounded-full border border-[#E6DFD6] bg-white px-4 py-2 text-sm font-medium text-[#7A3030] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#7A3030] hover:bg-[#7A3030] hover:text-white hover:shadow-md active:translate-y-0 active:scale-[0.98]"
          >
            View All Categories
            <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={2} />
          </Link>
        </div>
      ) : null}
    </section>
  );
};

export default CategoryGrid;
