import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const here = path.dirname(fileURLToPath(import.meta.url));

// Builds the React app into the plugin's assets folder as two predictable,
// un-hashed files (app.js, app.css) that WordPress enqueues directly.
export default defineConfig({
  logLevel: "warn",
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(here, "src") } },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: path.resolve(here, "../base44-app/assets"),
    emptyOutDir: true,
    cssCodeSplit: false,
    sourcemap: false,
    assetsInlineLimit: 100000000, // inline any images/fonts: output stays exactly 2 files
    rollupOptions: {
      input: path.resolve(here, "src/main.jsx"),
      output: {
        format: "iife", // classic <script>, no type="module" needed
        inlineDynamicImports: true,
        entryFileNames: "app.js",
        chunkFileNames: "app-[name].js",
        assetFileNames: (info) => {
          const name = (info.names && info.names[0]) || info.name || "";
          return name.endsWith(".css") ? "app.css" : "[name][extname]";
        },
      },
    },
  },
});
