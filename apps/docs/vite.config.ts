import path from "path";
import { createRequire } from "module";
import { defineConfig } from "vite";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";

const require = createRequire(import.meta.url);
// Same source of truth as the web app: the CLI's package.json version.
const version = require("../cli/package.json").version as string;

export default defineConfig({
  // Must match `basename` in react-router.config.ts.
  base: process.env.DOCS_BASE ?? "/termloop/",
  plugins: [tailwindcss(), reactRouter()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  server: {
    port: 5180,
    // The Markdown pages (docs/) and screenshots (images/) live at the repo root.
    fs: { allow: [path.resolve(import.meta.dirname, "../..")] },
  },
});
