import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

// Absolute /admin/ base for SpidyHost (LiteSpeed + Express under https://charustore.in/admin/).
// Override with VITE_BASE=./ for a root-hosted static deploy if needed.
export default defineConfig({
  base: process.env.VITE_BASE || "/admin/",
  plugins: [react(), tailwindcss()],
  server: { port: 5174 },
});
