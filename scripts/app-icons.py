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
  icons/<n>x<n>.png (Linux): picked up by electron-builder.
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
from PIL import Image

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


def app_pad(size: int) -> float:
    return 0.02 if size <= 32 else 0.05 if size <= 64 else APP_PAD


def electron() -> None:
    icon(1024, APP_PAD).save(ELECTRON / "icon.png", optimize=True)

    # macOS: iconutil writes every slot Finder/Dock look for (16…512 @1x and @2x).
    # Pillow is the fallback off-Mac, but it drops the 16/32 @1x entries.
    if shutil.which("iconutil"):
        with tempfile.TemporaryDirectory() as tmp:
            iconset = Path(tmp) / "icon.iconset"
            iconset.mkdir()
            for s in (16, 32, 128, 256, 512):
                icon(s, app_pad(s)).save(iconset / f"icon_{s}x{s}.png")
                icon(s * 2, app_pad(s)).save(iconset / f"icon_{s}x{s}@2x.png")
            subprocess.run(["iconutil", "-c", "icns", str(iconset), "-o", str(ELECTRON / "icon.icns")], check=True)
    else:
        icon(1024, APP_PAD).save(ELECTRON / "icon.icns", format="ICNS")

    # Windows: one image per size so small ones keep their tighter margin; 256 is the .ico max.
    ico = [icon(s, app_pad(s)) for s in (16, 24, 32, 48, 64, 128, 256)]
    ico[-1].save(ELECTRON / "icon.ico", format="ICO", sizes=[i.size for i in ico], append_images=ico[:-1])

    # Linux: electron-builder reads `<n>x<n>.png` names from a directory.
    linux = ELECTRON / "icons"
    linux.mkdir(exist_ok=True)
    for s in (16, 24, 32, 48, 64, 128, 256, 512, 1024):
        icon(s, app_pad(s)).save(linux / f"{s}x{s}.png", optimize=True)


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
