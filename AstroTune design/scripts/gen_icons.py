"""Generate AstroTune app icons (star + waveform mark) as PNGs.

Run from the project folder:  python scripts/gen_icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_ICONS = ROOT / "public" / "icons"
RES = ROOT / "android" / "app" / "src" / "main" / "res"

BG = (10, 10, 12, 255)  # #0A0A0C
FG = (255, 255, 255, 255)

# Mark geometry in a 512x512 box.
BARS = [
    (116, 236, 130, 260),
    (140, 220, 154, 276),
    (164, 200, 178, 296),
    (334, 200, 348, 296),
    (358, 220, 372, 276),
    (382, 236, 396, 260),
]
STAR = [
    ((256, 150), (260, 212), (282, 232), (316, 248)),
    ((316, 248), (282, 264), (260, 284), (256, 346)),
    ((256, 346), (252, 284), (230, 264), (196, 248)),
    ((196, 248), (230, 232), (252, 212), (256, 150)),
]


def cubic(p0, p1, p2, p3, steps=32):
    pts = []
    for i in range(steps + 1):
        t = i / steps
        u = 1 - t
        x = u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0]
        y = u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


STAR_PTS = [p for seg in STAR for p in cubic(*seg)]


def draw_mark(draw: ImageDraw.ImageDraw, size: int, scale: float, color=FG):
    """Draw the mark centered, scaled by `scale` relative to the 512 box."""
    k = size / 512 * scale
    off = (size - 512 * k) / 2
    for x0, y0, x1, y1 in BARS:
        r = (x1 - x0) / 2 * k
        draw.rounded_rectangle(
            [off + x0 * k, off + y0 * k, off + x1 * k, off + y1 * k],
            radius=r,
            fill=color,
        )
    draw.polygon([(off + x * k, off + y * k) for x, y in STAR_PTS], fill=color)


def render(size: int, *, bg: bool, round_icon: bool = False, scale: float = 1.0, radius_ratio: float = 0.22) -> Image.Image:
    ss = 4
    big = size * ss
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if bg:
        if round_icon:
            d.ellipse([0, 0, big - 1, big - 1], fill=BG)
        else:
            d.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * radius_ratio), fill=BG)
    draw_mark(d, big, scale)
    return img.resize((size, size), Image.LANCZOS)


def save(img: Image.Image, path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, "PNG")
    print("wrote", path.relative_to(ROOT))


def main():
    # Web / PWA icons
    save(render(512, bg=True, scale=1.0), PUBLIC_ICONS / "icon-512.png")
    save(render(192, bg=True, scale=1.0), PUBLIC_ICONS / "icon-192.png")
    save(render(180, bg=True, scale=1.0), PUBLIC_ICONS / "icon-180.png")
    save(render(512, bg=True, scale=0.86, radius_ratio=0.0), PUBLIC_ICONS / "icon-maskable-512.png")

    # Android legacy launcher icons (48dp base)
    densities = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
    for name, mult in densities.items():
        folder = RES / f"mipmap-{name}"
        save(render(int(48 * mult), bg=True, scale=0.92), folder / "ic_launcher.png")
        save(render(int(48 * mult), bg=True, round_icon=True, scale=0.82), folder / "ic_launcher_round.png")
        # Adaptive foreground: 108dp canvas, mark inside the 66dp safe zone.
        save(render(int(108 * mult), bg=False, scale=0.9), folder / "ic_launcher_foreground.png")


if __name__ == "__main__":
    main()
