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
    // in locale, come il Caddyfile online: datalake su 8000, cboe-gex su 8002, il Lab su 8010
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/cot": "http://127.0.0.1:8000",
      "/equity": "http://127.0.0.1:8000",
      "/gex": { target: "http://127.0.0.1:8002", rewrite: (p) => p.replace(/^\/gex/, "") || "/" },
      // il Lab: quello del docker compose (locale/) su 8010, col token di Mario dall'ambiente (LAB_TOKEN_MARIO)
      "/lab": {
        target: process.env.LAB_URL ?? "http://127.0.0.1:8010",
        rewrite: (p) => p.replace(/^\/lab/, "") || "/",
        headers: { Authorization: `Bearer ${process.env.LAB_TOKEN_MARIO ?? ""}` },
      },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
