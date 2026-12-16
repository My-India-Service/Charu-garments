/** Decode JWT payload without verifying (browser-side shape check only). */
export const decodeJwtPayload = (token) => {
  try {
    const part = String(token || "").split(".")[1];
    if (!part) return null;
    const normalized = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
};

/** Customer JWTs are `{ id }`. Admin JWTs are a raw string payload. */
export const isCustomerToken = (token) => {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload !== "object") return false;
  const id = payload.id || payload._id;
  return Boolean(String(id || "").trim());
};

export const clearStoreAuth = () => {
  localStorage.removeItem("token");
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("charu:auth-cleared"));
  }
};

/** Return a valid customer token, or clear and return empty. */
export const readCustomerToken = () => {
  const token = localStorage.getItem("token");
  if (!token) return "";
  if (!isCustomerToken(token)) {
    clearStoreAuth();
    return "";
  }
  return token;
};

export const isAuthFailureMessage = (message) =>
  /not authorized|login again|userid.*required/i.test(String(message || ""));
