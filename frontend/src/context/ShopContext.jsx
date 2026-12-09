import { createContext, useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import axios from "axios";
import { cartOfferPricing } from "../utils/offer";
import { findStock, variantKey, parseVariant } from "../utils/variant";

export const ShopContext = createContext();

const GUEST_CART_KEY = "charuGuestCart";
const VISITOR_KEY = "charuVisitorId";
const LEAD_KEY = "charuLeadContact";

const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const visitorId = () => {
  let id = localStorage.getItem(VISITOR_KEY);
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(id || "")) {
    id = crypto.randomUUID
      ? crypto.randomUUID()
      : `v-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    localStorage.setItem(VISITOR_KEY, id);
  }
  return id;
};

const phoneDigits = (value) => {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length === 12) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : "";
};

const countCart = (cart) => {
  let total = 0;
  Object.values(cart || {}).forEach((sizes) => {
    Object.values(sizes || {}).forEach((qty) => {
      if (Number(qty) > 0) total += Number(qty);
    });
  });
  return total;
};

const mergeCarts = (base, extra) => {
  const next = structuredClone(base || {});
  Object.entries(extra || {}).forEach(([itemId, sizes]) => {
    if (!sizes || typeof sizes !== "object") return;
    next[itemId] = next[itemId] || {};
    Object.entries(sizes).forEach(([size, qty]) => {
      if (Number(qty) > 0) {
        next[itemId][size] = (Number(next[itemId][size]) || 0) + Number(qty);
      }
    });
  });
  return next;
};

const keepCartLines = (primary, extra) => {
  const next = structuredClone(primary || {});
  Object.entries(extra || {}).forEach(([itemId, sizes]) => {
    if (!sizes || typeof sizes !== "object") return;
    next[itemId] = next[itemId] || {};
    Object.entries(sizes).forEach(([size, qty]) => {
      const count = Number(qty) || 0;
      if (count > (Number(next[itemId][size]) || 0)) next[itemId][size] = count;
    });
  });
  return next;
};

const ShopContextProvider = (props) => {
  const currency = "₹";
  const backendUrl =
    import.meta.env.VITE_BACKEND_URL || "https://charustore.in";
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [showSearch, setShowSearch] = useState(false);
  const [cartItems, setCartItems] = useState(() =>
    localStorage.getItem("token") ? {} : readJson(GUEST_CART_KEY, {}),
  );
  const [token, setToken] = useState("");
  const [leadContact, setLeadContact] = useState(() =>
    readJson(LEAD_KEY, { name: "", phone: "" }),
  );
  const [askLead, setAskLead] = useState(false);
  const cartRef = useRef(cartItems);
  const guestRef = useRef(cartItems);
  const contactRef = useRef(leadContact);
  const tokenRef = useRef("");
  const cartSyncRef = useRef(null);

  if (!localStorage.getItem("token")) {
    guestRef.current = cartItems;
  }
  cartRef.current = cartItems;
  const [deliverySettings, setDeliverySettings] = useState({
    defaultCharge: 10,
    freeAbove: 0,
  });
  const [siteSettings, setSiteSettings] = useState({
    phone: "",
    whatsappPhone: "",
    email: "",
    address: "",
  });
  const [categories, setCategories] = useState([
    {
      name: "Men",
      subCategories: [{ name: "Topwear" }, { name: "Bottomwear" }, { name: "Winterwear" }],
    },
    {
      name: "Women",
      subCategories: [{ name: "Topwear" }, { name: "Bottomwear" }, { name: "Winterwear" }],
    },
    {
      name: "Kids",
      subCategories: [{ name: "Topwear" }, { name: "Bottomwear" }, { name: "Winterwear" }],
    },
  ]);
  const delivery_fee = Number(deliverySettings.defaultCharge ?? 10);
  const freeAbove = Number(deliverySettings.freeAbove || 0);

  const addToCart = async (itemId, size, color = "") => {
    if (!size) {
      toast.error("Select Product Size");
      return false;
    }

    const key = variantKey(color, size);
    const label = color ? `${color} / ${size}` : `size ${size}`;
    const product = products.find((item) => item._id === itemId);
    const stockRows = product?.stock || [];
    const stockRow = findStock(product, size, color);
    const nextQty = (cartItems[itemId]?.[key] || 0) + 1;
    if (stockRows.length && (!stockRow || nextQty > stockRow.quantity)) {
      toast.error(
        stockRow && stockRow.quantity > 0
          ? `Only ${stockRow.quantity} left in ${label}`
          : `${label} is out of stock`,
      );
      return false;
    }

    let cartData = structuredClone(cartItems);

    if (cartData[itemId]) {
      if (cartData[itemId][key]) {
        cartData[itemId][key] += 1;
      } else {
        cartData[itemId][key] = 1;
      }
    } else {
      cartData[itemId] = {};
      cartData[itemId][key] = 1;
    }

    setCartItems(cartData);
    cartRef.current = cartData;
    if (!token) {
      guestRef.current = cartData;
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cartData));
      if (!phoneDigits(leadContact.phone)) setAskLead(true);
    }

    if (token) {
      try {
        await axios.post(
          backendUrl + "/api/cart/add",
          { itemId, size: key },
          { headers: { token } },
        );
      } catch (error) {
        console.log(error);
        toast.error(error.message);
      }
    }
  };

  const updateQuantity = async (itemId, size, quantity) => {
    const product = products.find((item) => item._id === itemId);
    const stockRows = product?.stock || [];
    const parsed = parseVariant(size);
    const stockRow = findStock(product, parsed.size, parsed.color);
    const label = parsed.color ? `${parsed.color} / ${parsed.size}` : `size ${parsed.size}`;
    if (quantity > 0 && stockRows.length && (!stockRow || quantity > stockRow.quantity)) {
      toast.error(
        stockRow
          ? `Only ${stockRow.quantity} left in ${label}`
          : `${label} is out of stock`,
      );
      return;
    }

    let cartData = structuredClone(cartItems);

    if (quantity <= 0) {
      // Remove the size entry
      delete cartData[itemId][size];
      // If no sizes left for this item, remove the item entirely
      if (Object.keys(cartData[itemId]).length === 0) {
        delete cartData[itemId];
      }
    } else {
      cartData[itemId][size] = quantity;
    }

    setCartItems(cartData);
    cartRef.current = cartData;
    if (!token) {
      guestRef.current = cartData;
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cartData));
    }

    if (token) {
      try {
        await axios.post(
          backendUrl + "/api/cart/update", // ← fixed: was /api/cart/add
          { itemId, size, quantity },
          { headers: { token } },
        );
      } catch (error) {
        console.log(error);
        toast.error(error.message);
      }
    }
  };

  const getCartCount = () => {
    let totalCount = 0;
    for (const items in cartItems) {
      for (const item in cartItems[items]) {
        try {
          if (cartItems[items][item] > 0) {
            totalCount += cartItems[items][item];
          }
        } catch (error) {}
      }
    }
    return totalCount;
  };

  const getCartAmount = () => cartOfferPricing(products, cartItems).subtotal;

  const getOfferSaving = () => cartOfferPricing(products, cartItems).saving;

  const getProductsData = async () => {
    setProductsLoading(true);
    try {
      const response = await axios.get(backendUrl + "/api/product/list", {
        timeout: 20000,
      });
      if (response.data.success) {
        setProducts(response.data.products || []);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.log(error);
      toast.error(error.message || "Could not load products");
    } finally {
      setProductsLoading(false);
    }
  };

  const guestCartSnapshot = () => {
    const stored = readJson(GUEST_CART_KEY, {});
    const remembered = guestRef.current || {};
    const live = !tokenRef.current ? cartRef.current || {} : {};
    return keepCartLines(keepCartLines(live, remembered), stored);
  };

  const getUserCart = async (userToken) => {
    if (cartSyncRef.current) return cartSyncRef.current;

    const guest = guestCartSnapshot();
    cartSyncRef.current = (async () => {
      try {
        const response = await axios.post(
          backendUrl + "/api/cart/get",
          {},
          { headers: { token: userToken } },
        );
        if (!response.data.success) {
          if (countCart(guest) > 0) setCartItems(guest);
          return;
        }
        const merged = mergeCarts(response.data.cartData || {}, guest);
        cartRef.current = merged;
        setCartItems(merged);
        if (countCart(guest) > 0) {
          const saved = await axios.post(
            backendUrl + "/api/cart/replace",
            { cartData: merged },
            { headers: { token: userToken } },
          );
          if (!saved.data?.success) {
            throw new Error(saved.data?.message || "Could not save cart");
          }
          guestRef.current = {};
          localStorage.removeItem(GUEST_CART_KEY);
        }
      } catch (error) {
        console.log(error);
        if (countCart(guest) > 0) setCartItems(guest);
        toast.error(error.message);
      } finally {
        cartSyncRef.current = null;
      }
    })();

    return cartSyncRef.current;
  };

  const saveLeadContact = (name, phone) => {
    const normalized = phoneDigits(phone);
    if (!normalized) {
      toast.error("Enter a valid 10-digit WhatsApp number");
      return false;
    }
    const next = { name: String(name || "").trim().slice(0, 80), phone: normalized };
    localStorage.setItem(LEAD_KEY, JSON.stringify(next));
    setLeadContact(next);
    setAskLead(false);
    toast.success("WhatsApp number saved");
    return true;
  };

  useEffect(() => {
    getProductsData();
  }, []);

  useEffect(() => {
    axios
      .get(backendUrl + "/api/delivery/settings")
      .then((response) => {
        if (response.data.success) setDeliverySettings(response.data.settings);
      })
      .catch(() => {});
    axios
      .get(backendUrl + "/api/settings")
      .then((response) => {
        if (response.data.success) setSiteSettings(response.data.settings);
      })
      .catch(() => {});
    axios
      .get(backendUrl + "/api/category/list")
      .then((response) => {
        if (response.data.success) setCategories(response.data.categories || []);
      })
      .catch(() => {});
  }, [backendUrl]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const affiliate = params.get("aff");
    const referral = params.get("ref");
    if (affiliate) localStorage.setItem("affiliateCode", affiliate.trim().toUpperCase());
    if (referral) localStorage.setItem("referralCode", referral.trim().toUpperCase());
  }, []);

  useEffect(() => {
    const savedToken = localStorage.getItem("token");
    if (!token && savedToken) setToken(savedToken);
  }, []);

  useEffect(() => {
    if (token) getUserCart(token);
  }, [token]);

  useEffect(() => {
    if (token || localStorage.getItem("token")) return;
    guestRef.current = cartItems;
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cartItems));
  }, [cartItems, token]);

  useEffect(() => {
    cartRef.current = cartItems;
    contactRef.current = leadContact;
    tokenRef.current = token;
  }, [cartItems, leadContact, token]);

  useEffect(() => {
    const postLead = (keepalive) => {
      const cartData = cartRef.current || {};
      const contact = contactRef.current || {};
      const phone = phoneDigits(contact.phone);
      if (!countCart(cartData) && !phone) return;
      const payload = {
        visitorId: visitorId(),
        name: contact.name || "",
        phone,
        cartData,
      };
      const headers = { "Content-Type": "application/json" };
      if (tokenRef.current) headers.token = tokenRef.current;
      const url = backendUrl + "/api/lead/sync";
      if (keepalive) {
        fetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
          keepalive: true,
        }).catch(() => {});
        return;
      }
      axios.post(url, payload, { headers }).catch(() => {});
    };

    const timer = setTimeout(() => postLead(false), 800);
    const onHide = () => {
      if (document.visibilityState === "hidden") postLead(true);
    };
    const onPageHide = () => postLead(true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [cartItems, leadContact, token, backendUrl]);

  const value = {
    products,
    productsLoading,
    currency,
    delivery_fee,
    freeAbove,
    search,
    setSearch,
    showSearch,
    setShowSearch,
    cartItems,
    setCartItems,
    addToCart,
    updateQuantity,
    getCartCount,
    getCartAmount,
    getOfferSaving,
    backendUrl,
    setToken,
    token,
    leadContact,
    askLead,
    setAskLead,
    saveLeadContact,
    siteSettings,
    categories,
  };

  return (
    <ShopContext.Provider value={value}>{props.children}</ShopContext.Provider>
  );
};

export default ShopContextProvider;
