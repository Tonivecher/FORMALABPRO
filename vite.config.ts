import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const root = import.meta.dirname;

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? "/",
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, "index.html"),
        "mebel-po-chertezham": resolve(root, "mebel-po-chertezham/index.html"),
        "stenovye-paneli-shpon": resolve(root, "stenovye-paneli-shpon/index.html"),
        "vstroennye-shkafy-garderobnye": resolve(root, "vstroennye-shkafy-garderobnye/index.html"),
        "mebel-dlya-restoranov-horeca": resolve(root, "mebel-dlya-restoranov-horeca/index.html"),
        "torgovoe-oborudovanie-resepshn": resolve(root, "torgovoe-oborudovanie-resepshn/index.html"),
        privacy: resolve(root, "privacy/index.html"),
      },
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom")) {
            return "react";
          }

          if (id.includes("node_modules/framer-motion")) {
            return "motion";
          }

          if (
            id.includes("node_modules/lenis") ||
            id.includes("node_modules/clsx") ||
            id.includes("node_modules/tailwind-merge") ||
            id.includes("node_modules/lucide-react")
          ) {
            return "vendor";
          }
        },
      },
    },
  },
});
