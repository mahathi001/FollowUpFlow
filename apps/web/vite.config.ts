import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Read VITE_* variables from the single .env at the repo root.
  envDir: "../..",
  server: {
    port: 5173,
    // In development the API runs separately on :3001; in production both share one domain.
    proxy: {
      "/api": "http://localhost:3001",
      "/mcp": "http://localhost:3001",
    },
  },
});
