import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// API du module comptable : profil « accounting » sur le port 8081
// (voir scripts/accounting.sh). Modifiable au démarrage :
//   REGIDESO_API=http://192.168.1.10:8081 npm run dev
const api = process.env.REGIDESO_API ?? "http://127.0.0.1:8081";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "0.0.0.0",
    port: 5174,
    proxy: {
      "/api": { target: api, changeOrigin: false },
    },
  },
  preview: {
    host: "0.0.0.0",
    port: 4174,
    proxy: {
      "/api": { target: api, changeOrigin: false },
    },
  },
});
