"""Rebuild icon/splash assets: eliminate white corners, proper adaptive layers."""

from __future__ import annotations

from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
SRC = ASSETS / "icon.png"
BLUE = (0, 33, 104, 255)  # #002168


def ensure_rgba(img: Image.Image) -> Image.Image:
    return img.convert("RGBA")


def is_light_corner(px: tuple[int, int, int, int]) -> bool:
    r, g, b, a = px
    if a < 10:
        return True
    # Near-white / light gray corner filler (not the intentional logo whites inside blue)
    return r > 230 and g > 230 and b > 230


def flood_corners_to_blue(img: Image.Image) -> Image.Image:
    """Replace white/transparent corner regions with brand blue via flood-fill."""
    out = ensure_rgba(img).copy()
    w, h = out.size
    px = out.load()
    seeds = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
    # Also seed a few pixels along each corner diagonal
    for i in range(1, 12):
        seeds.extend(
            [
                (i, i),
                (w - 1 - i, i),
                (i, h - 1 - i),
                (w - 1 - i, h - 1 - i),
            ]
        )

    seen: set[tuple[int, int]] = set()
    q: deque[tuple[int, int]] = deque()
    for s in seeds:
        if 0 <= s[0] < w and 0 <= s[1] < h and is_light_corner(px[s[0], s[1]]):
            q.append(s)
            seen.add(s)

    while q:
        x, y = q.popleft()
        px[x, y] = BLUE
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen:
                if is_light_corner(px[nx, ny]):
                    seen.add((nx, ny))
                    q.append((nx, ny))
    return out


def full_bleed(size: int) -> Image.Image:
    src = flood_corners_to_blue(Image.open(SRC))
    return src.resize((size, size), Image.Resampling.LANCZOS)


def circular_transparent(base: Image.Image, pad_ratio: float = 0.02) -> Image.Image:
    """Circular logo on transparent square (no white angles)."""
    size = base.size[0]
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    inset = max(1, int(size * pad_ratio))
    draw.ellipse((inset, inset, size - inset - 1, size - inset - 1), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(base, (0, 0), mask)
    return out


def adaptive_foreground(base: Image.Image, size: int = 1024) -> Image.Image:
    """
    Adaptive foreground: circular mark in Android safe zone on transparent canvas.
    Background layer supplies brand blue in masked corners.
    """
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    content = int(size * 0.72)
    logo = circular_transparent(
        base.resize((content, content), Image.Resampling.LANCZOS),
        pad_ratio=0.01,
    )
    offset = (size - content) // 2
    canvas.paste(logo, (offset, offset), logo)
    return canvas


def solid_blue(size: int = 1024) -> Image.Image:
    return Image.new("RGBA", (size, size), BLUE)


def main() -> None:
    # Work from original file before overwriting
    cleaned = flood_corners_to_blue(Image.open(SRC))
    icon = cleaned.resize((1024, 1024), Image.Resampling.LANCZOS)
    # Second pass after resize in case scaling reintroduces fringe
    icon = flood_corners_to_blue(icon)
    icon.save(ASSETS / "icon.png", "PNG", optimize=True)

    adaptive_foreground(icon, 1024).save(
        ASSETS / "android-icon-foreground.png", "PNG", optimize=True
    )
    solid_blue(1024).save(ASSETS / "android-icon-background.png", "PNG", optimize=True)

    splash_mark = circular_transparent(icon, pad_ratio=0.015)
    splash_mark.save(ASSETS / "splash-icon.png", "PNG", optimize=True)

    icon.resize((192, 192), Image.Resampling.LANCZOS).save(
        ASSETS / "favicon.png", "PNG", optimize=True
    )

    print("Updated brand assets (white corners flooded to #002168).")


if __name__ == "__main__":
    main()
