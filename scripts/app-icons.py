# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow", "resvg-py"]
# ///
"""Builds every TermLoop icon from the shared brand package (packages/brand).

usage (from the repo root):
    pnpm icons                      # = uv run scripts/app-icons.py

Source: packages/brand/icons/app-icon.svg, BetaIcons' `developer/terminal`
(github.com/betaversionio/icons). Its fills are `var(--icon-primary)` /
`var(--icon-secondary)`; the colours are read from packages/brand/theme.css (light
:root), the same tokens the apps use, so icons and UI never drift apart.

Writes:
- apps/electron/build/icon.png (1024), icon.icns (macOS), icon.ico (Windows),
  icons/<n>x<n>.png (Linux): picked up by electron-builder. These put the artwork on a
  dark rounded tile with an amber glow (see app_icon); everything else stays transparent.
- apps/vscode-extension/media/icon.png (512): the extension's marketplace icon.
- packages/web/public/favicon.ico, favicon-16x16/32x32.png, icon-192/512.png,
  apple-icon.png (white square; iOS rounds the corners and has no transparency).
  (public/icon.svg is the logo mark used by the menu bar, not this icon.)
- apps/docs/public/favicon.ico, favicon-16x16/32x32.png, apple-icon.png: the docs site.
"""
import re
import io
import shutil
import subprocess
import tempfile
from pathlib import Path

import resvg_py
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "packages/brand"
SOURCE = BRAND / "icons/app-icon.svg"
ELECTRON = ROOT / "apps/electron/build"
VSCODE = ROOT / "apps/vscode-extension/media"
WEB = ROOT / "packages/web/public"
DOCS = ROOT / "apps/docs/public"


def theme_color(name: str) -> str:
    """A colour token from the brand theme's light :root block (the first definition)."""
    css = (BRAND / "theme.css").read_text()
    m = re.search(rf"--{name}:\s*(#[0-9a-fA-F]{{3,8}})", css)
    if not m:
        raise SystemExit(f"--{name} not found in packages/brand/theme.css")
    return m.group(1)


PRIMARY = theme_color("icon-primary")      # accents: title bar, prompt
SECONDARY = theme_color("icon-secondary")  # body


def baked(path: Path) -> str:
    """The SVG with the brand colours written in, so it works as a plain <img>."""
    return (
        path.read_text()
        .replace("var(--icon-primary, #2E6DFF)", PRIMARY)
        .replace("var(--icon-secondary, #FF8A00)", SECONDARY)
    )


SVG = baked(SOURCE)

# Render once, large, and crop to the artwork so every size controls its own margin.
_big = Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=SVG, width=2048, height=2048)))).convert("RGBA")
ART = _big.crop(_big.getchannel("A").getbbox())


def icon(size: int, pad: float, bg: str | None = None) -> Image.Image:
    """The artwork centred on a `size` square with `pad` (share of size) on each side."""
    canvas = Image.new("RGBA", (size, size), bg or (0, 0, 0, 0))
    inner = size * (1 - 2 * pad)
    scale = inner / max(ART.size)
    w, h = max(1, round(ART.width * scale)), max(1, round(ART.height * scale))
    art = ART.resize((w, h), Image.LANCZOS)
    canvas.alpha_composite(art, ((size - w) // 2, (size - h) // 2))
    return canvas


# App icons get a desktop-style margin; tiny favicons use almost all the space.
APP_PAD = 0.09

# ── Desktop app tile ───────────────────────────────────────────────────────────
# The desktop app icon is the artwork on a rounded tile, like other macOS/Windows/Linux
# app icons, instead of floating on transparency. The tile is a warm near-black (the
# app's own dark background) with an amber glow from the brand colour behind the
# artwork, so it reads as TermLoop in a dock full of light icons.
TILE_TOP = "#2a2420"      # warm charcoal
TILE_BOTTOM = "#0d0b0a"   # the app's near-black background, warmed
GLOW = "#F59E0B"          # amber-500, the brand colour (packages/brand/theme.css --primary)


def tile_pad(size: int) -> float:
    # macOS: the tile is 824/1024 of the canvas (Apple's icon grid). Small sizes fill more.
    return 0.03 if size <= 32 else 0.06 if size <= 64 else 100 / 1024


def app_icon(size: int) -> Image.Image:
    """The desktop app icon: rounded tile + glow + artwork, with a soft drop shadow."""
    pad = tile_pad(size)
    t = size * (1 - 2 * pad)           # tile edge
    x = size * pad
    r = t * 0.2237                     # macOS-like corner radius
    stroke = max(1.0, size / 512)
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="{TILE_TOP}"/><stop offset="1" stop-color="{TILE_BOTTOM}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.47" r="0.5">
      <stop offset="0" stop-color="{GLOW}" stop-opacity="0.42"/>
      <stop offset="0.55" stop-color="{GLOW}" stop-opacity="0.10"/>
      <stop offset="1" stop-color="{GLOW}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.16"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0.03"/>
      <stop offset="1" stop-color="{GLOW}" stop-opacity="0.18"/>
    </linearGradient>
    <clipPath id="clip"><rect x="{x}" y="{x}" width="{t}" height="{t}" rx="{r}"/></clipPath>
  </defs>
  <rect x="{x}" y="{x}" width="{t}" height="{t}" rx="{r}" fill="url(#bg)"/>
  <g clip-path="url(#clip)"><rect x="{x}" y="{x}" width="{t}" height="{t}" fill="url(#glow)"/></g>
  <rect x="{x + stroke / 2}" y="{x + stroke / 2}" width="{t - stroke}" height="{t - stroke}" rx="{r - stroke / 2}"
        fill="none" stroke="url(#rim)" stroke-width="{stroke}"/>
</svg>"""
    tile = Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=svg)))).convert("RGBA")

    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    if size >= 64:
        # Drop shadow under the tile, as macOS draws for its own icons.
        alpha = tile.getchannel("A").point(lambda a: a * 0.45)
        shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        shadow.putalpha(alpha)
        shadow = shadow.filter(ImageFilter.GaussianBlur(size * 0.018))
        canvas.alpha_composite(shadow, (0, round(size * 0.012)))
    canvas.alpha_composite(tile)

    # Artwork at ~64% of the tile (more at favicon sizes), nudged up to sit optically centred.
    inner = t * (0.80 if size <= 32 else 0.72 if size <= 64 else 0.64)
    scale = inner / max(ART.size)
    w, h = max(1, round(ART.width * scale)), max(1, round(ART.height * scale))
    art = ART.resize((w, h), Image.LANCZOS)
    ax, ay = round((size - w) / 2), round((size - h) / 2 - t * 0.01)
    if size >= 64:
        art_shadow = Image.new("RGBA", art.size, (0, 0, 0, 0))
        art_shadow.putalpha(art.getchannel("A").point(lambda a: a * 0.55))
        art_shadow = art_shadow.filter(ImageFilter.GaussianBlur(size * 0.014))
        canvas.alpha_composite(art_shadow, (ax, ay + round(size * 0.016)))
    canvas.alpha_composite(art, (ax, ay))
    return canvas


def electron() -> None:
    app_icon(1024).save(ELECTRON / "icon.png", optimize=True)

    # macOS: iconutil writes every slot Finder/Dock look for (16…512 @1x and @2x).
    # Pillow is the fallback off-Mac, but it drops the 16/32 @1x entries.
    if shutil.which("iconutil"):
        with tempfile.TemporaryDirectory() as tmp:
            iconset = Path(tmp) / "icon.iconset"
            iconset.mkdir()
            for s in (16, 32, 128, 256, 512):
                app_icon(s).save(iconset / f"icon_{s}x{s}.png")
                app_icon(s * 2).save(iconset / f"icon_{s}x{s}@2x.png")
            subprocess.run(["iconutil", "-c", "icns", str(iconset), "-o", str(ELECTRON / "icon.icns")], check=True)
    else:
        app_icon(1024).save(ELECTRON / "icon.icns", format="ICNS")

    # Windows: one image per size so small ones keep their tighter margin; 256 is the .ico max.
    ico = [app_icon(s) for s in (16, 24, 32, 48, 64, 128, 256)]
    ico[-1].save(ELECTRON / "icon.ico", format="ICO", sizes=[i.size for i in ico], append_images=ico[:-1])

    # Linux: electron-builder reads `<n>x<n>.png` names from a directory.
    linux = ELECTRON / "icons"
    linux.mkdir(exist_ok=True)
    for s in (16, 24, 32, 48, 64, 128, 256, 512, 1024):
        app_icon(s).save(linux / f"{s}x{s}.png", optimize=True)


def vscode() -> None:
    icon(512, 0.04).save(VSCODE / "icon.png", optimize=True)


def web() -> None:
    icon(16, 0.0).save(WEB / "favicon-16x16.png")
    icon(32, 0.02).save(WEB / "favicon-32x32.png")
    icon(192, 0.06).save(WEB / "icon-192.png", optimize=True)
    icon(512, 0.06).save(WEB / "icon-512.png", optimize=True)
    fav = [icon(16, 0.0), icon(32, 0.02), icon(48, 0.03)]
    fav[-1].save(WEB / "favicon.ico", sizes=[i.size for i in fav], append_images=fav[:-1])
    icon(180, 0.14, bg="#ffffff").convert("RGB").save(WEB / "apple-icon.png")


def docs() -> None:
    icon(16, 0.0).save(DOCS / "favicon-16x16.png")
    icon(32, 0.02).save(DOCS / "favicon-32x32.png")
    fav = [icon(16, 0.0), icon(32, 0.02), icon(48, 0.03)]
    fav[-1].save(DOCS / "favicon.ico", sizes=[i.size for i in fav], append_images=fav[:-1])
    icon(180, 0.14, bg="#ffffff").convert("RGB").save(DOCS / "apple-icon.png")


if __name__ == "__main__":
    print(f"brand colours: {PRIMARY} / {SECONDARY}")
    electron()
    vscode()
    web()
    docs()
    print("✔ icons in apps/electron/build, apps/vscode-extension/media, packages/web/public, apps/docs/public")
