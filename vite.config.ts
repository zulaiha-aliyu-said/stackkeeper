import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
// @ts-expect-error plain JS build script without types
import { generatePwaIcons } from "./scripts/pwa-icons.mjs";

// Generate PWA icons (192/512/maskable/apple-touch) from the icon design at
// build/dev start, so no binary icon files need to be committed.
const pwaIcons = () => ({
  name: "stackvault-pwa-icons",
  buildStart() {
    generatePwaIcons(path.resolve(__dirname, "public/icons"));
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      }
    }
  },
  plugins: [pwaIcons(), react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
