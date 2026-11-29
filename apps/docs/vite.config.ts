import { copyFileSync } from "fs";
import path from "path";
import { createRequire } from "module";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const require = createRequire(import.meta.url);
// Same source of truth as the web app: the CLI's package.json version.
const version = require("../cli/package.json").version as string;

/**
 * GitHub Pages has no SPA fallback: serving index.html as 404.html makes deep links like
 * /termloop/docs/cli load the app, which then routes client-side.
 */
function spaFallback(): Plugin {
  return {
    name: "spa-404-fallback",
    closeBundle() {
      const out = path.resolve(import.meta.dirname, "dist");
      copyFileSync(path.join(out, "index.html"), path.join(out, "404.html"));
    },
  };
}

export default defineConfig({
  // Project page: https://betaversionio.github.io/termloop/  (override with DOCS_BASE=/)
  base: process.env.DOCS_BASE ?? "/termloop/",
  plugins: [react(), tailwindcss(), spaFallback()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  server: {
    port: 5180,
    // Screenshots are read straight from the repo's images/ folder.
    fs: { allow: [path.resolve(import.meta.dirname, "../..")] },
  },
});
