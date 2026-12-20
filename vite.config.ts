import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/supabase/vite";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mcpPlugin(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "autoUpdate",
      devOptions: {
        enabled: false,
      },
      workbox: {
        navigateFallbackDenylist: [/^\/~oauth/],
        globPatterns: ["**/*.{js,css,html,ico,png,svg,jpg,woff2}"],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      manifest: {
        name: "Chapter 84 Connect",
        short_name: "Ch84 Connect",
        description: "EAA Chapter 84 members services portal",
        theme_color: "#1e3a5f",
        background_color: "#ffffff",
        display: "standalone",
        orientation: "portrait-primary",
        start_url: "/",
        scope: "/",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/maplibre-gl/") || id.includes("/node_modules/@maplibre/")) {
            return "flyboard-map-engine";
          }
          if (id.includes("/node_modules/leaflet/") || id.includes("/node_modules/react-leaflet/") || id.includes("/node_modules/@react-leaflet/")) {
            return "flyboard-map-controls";
          }
          if (id.endsWith("/_shared/flyboard/airports.json")) {
            return "flyboard-airports";
          }
          if (id.includes("/node_modules/recharts/") || /\/node_modules\/(?:d3-[^/]+|victory-vendor)\//.test(id)) {
            return "statistics-charts";
          }
          if (id.includes("/node_modules/xlsx/")) {
            return "roster-spreadsheets";
          }
        },
      },
    },
  },
}));
