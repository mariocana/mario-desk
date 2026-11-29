import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: {
    port: 5173,
    // in locale, come il Caddyfile online: datalake su 8000, cboe-gex su 8002
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/cot": "http://127.0.0.1:8000",
      "/equity": "http://127.0.0.1:8000",
      "/gex": { target: "http://127.0.0.1:8002", rewrite: (p) => p.replace(/^\/gex/, "") || "/" },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
