# @termloop/brand

TermLoop's shared branding — the single source of truth for the web app (`packages/web`) and the docs site (`apps/docs`).

| File | What |
| --- | --- |
| `theme.css` | Fonts (Poppins + Geist Mono), colour tokens for light and dark, their Tailwind mapping, base styles and the shared effects (`animate-rise`, `tl-ping`, `tl-flow`, `tl-travel`, `tl-shimmer`) |
| `icons/app-icon.svg` | The app icon source (BetaIcons `developer/terminal`) |

## Use

```css
@import 'tailwindcss';
@import '@termloop/brand/theme.css';
/* app-only styles below */
```

Add `"@termloop/brand": "workspace:*"` to the app's dependencies.

## Changing the brand

- **Colours**: edit the tokens in `theme.css`. Both apps pick them up.
- **Icon colours / app icon**: `--icon-primary` and `--icon-secondary` (light `:root`) also colour the generated app icons. After changing them or `icons/app-icon.svg`, run `pnpm icons` at the repo root to regenerate the Electron, VS Code, web and docs icons.
