/** Single source for the admin API origin (no trailing slash). */
export const API_BASE_URL = String(import.meta.env.VITE_BACKEND_URL || "")
  .trim()
  .replace(/\/$/, "");
