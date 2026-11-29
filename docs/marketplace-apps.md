---
title: Build marketplace apps
description: Make your own desktop apps and widgets.
icon: DeveloperProject
keywords: sdk react marketplace widget contribute
---

The desktop's App Store runs small React apps and widgets. They get the connected server's terminal, files and stats through the `@termloop/react` SDK, and use TermLoop's own React and UI components.

- **Apps** open in a window from the dock, Launchpad or a file type (e.g. Docker, Image Viewer).
- **Widgets** sit on the desktop (e.g. Clock, Server Stats).

## Create one

1. **Scaffold**

   ```bash
   npm create termloop-app my-app
   npm create termloop-app my-widget -- --widget
   ```

1. **Build**

   ```bash
   cd my-app
   npm install
   npm run build          # → dist/<id>.js
   ```

1. **Add it to TermLoop**

   Put the bundle and icon under `packages/web/public`, add your manifest to the app or widget catalog, run `pnpm validate-catalog` and open a pull request. The full steps are in CONTRIBUTING.md.

## A minimal app

```tsx title="src/main.tsx"
import { defineApp, type TermLoopSDK, type MarketplaceAppProps } from "@termloop/react";

defineApp("hello", (sdk: TermLoopSDK) => {
  const { ui, hooks } = sdk;

  function Hello({ connectionId }: MarketplaceAppProps) {
    const stats = hooks.useStats(connectionId);
    return <ui.Card>CPU: {stats.data?.cpu.usagePercent ?? "…"}%</ui.Card>;
  }

  return { default: Hello };
});
```

Hooks include `useConnection`, `useSSH`, `useSFTP`, `useStats` and `useFileList`; UI includes Button, Card, Dialog, Tabs and more.
