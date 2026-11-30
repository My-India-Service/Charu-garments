import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

// Relative base works on:
// - SpidyHost: https://charustore.in/admin/  → ./assets → /admin/assets
// - Render static: https://charu-garments-admin.onrender.com/ → ./assets → /assets
// Override with VITE_BASE=/admin/ if you need absolute paths.
export default defineConfig({
  base: process.env.VITE_BASE || "./",
  plugins: [react(), tailwindcss()],
  server: { port: 5174 },
});
