import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Resolve ethers.js dengan benar di browser
  resolve: {
    alias: {
      // Pastikan ethers resolve ke versi ESM
    },
  },
  optimizeDeps: {
    include: ["ethers"],
  },
});
