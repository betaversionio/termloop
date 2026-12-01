import { defineConfig } from "tsdown";

// Inline the workspace client so the packaged app ships no workspace packages.
// electron is provided by the runtime; electron-updater stays a real dependency
// because it lazy-loads its platform-specific updaters.
const deps = {
  alwaysBundle: ["@termloop/client", "@termloop/shared"],
  neverBundle: ["electron", "electron-updater", "express"],
  onlyBundle: false as const,
};

export default defineConfig([
  {
    // Main process, and the utility process that hosts the TermLoop server.
    entry: { main: "src/main.ts", "server-host": "src/server-host.ts" },
    format: "esm",
    platform: "node",
    clean: true,
    dts: false,
    fixedExtension: false,
    deps,
  },
  {
    // Sandboxed preloads must be CommonJS.
    entry: { preload: "src/preload.ts" },
    format: "cjs",
    platform: "node",
    clean: false,
    dts: false,
    fixedExtension: true,
    deps,
  },
]);
