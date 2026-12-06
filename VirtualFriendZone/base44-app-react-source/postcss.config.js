import tailwindcss from "tailwindcss";
import autoprefixer from "autoprefixer";
import prefixSelector from "postcss-prefix-selector";

const ROOT = "#base44-root";

// CSS isolation: every selector Tailwind emits (utilities, preflight reset,
// theme variables) is confined to the app container so the WordPress theme's
// header, footer and fonts are never touched.
export default {
  plugins: [
    tailwindcss,
    prefixSelector({
      prefix: ROOT,
      transform(prefix, selector, prefixed) {
        const s = selector.trim();
        if (s.startsWith(prefix)) return s;
        if (s === "html" || s === "body" || s === ":root" || s === ":host") return prefix;
        if (s === ".dark") return `${prefix}.dark`;
        // Tailwind's dark variant emits ".dark .dark\:x": the dark class sits on the root itself.
        if (s.startsWith(".dark ")) return `${prefix}.dark ${s.slice(6)}`;
        return prefixed;
      },
    }),
    autoprefixer,
  ],
};
