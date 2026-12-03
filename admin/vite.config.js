import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

// Same build is served two ways:
// - Render static site at https://charu-garments-admin.onrender.com/ (domain root)
// - Express on SpidyHost at https://charustore.in/admin/
// Relative asset URLs plus the <base> tag in index.html pick the right prefix.
// Set VITE_BASE only if a host needs a fixed absolute prefix.
export default defineConfig({
  base: process.env.VITE_BASE || "./",
  plugins: [react(), tailwindcss()],
  server: { port: 5174 },
});
