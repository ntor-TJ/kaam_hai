import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

// Admin Command Center — standalone web SPA that reuses the workspace's typed
// API client. Set VITE_API_URL to point at the API (e.g. http://localhost:5000).
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  server: { host: "0.0.0.0", allowedHosts: true },
});
