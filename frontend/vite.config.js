import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite configuration for PARTH – Voice for People.
// When your teammate connects the backend / Sarvam API later,
// requests to /api/* will automatically forward to http://localhost:3000.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});
