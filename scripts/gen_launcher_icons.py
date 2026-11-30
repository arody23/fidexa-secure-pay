"""Generate sharp FidexaPay launcher icons (transparent mark on brand navy)."""
from __future__ import annotations

import os
from PIL import Image, ImageDraw

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT_DIR = os.path.join(BASE, 'android', 'app', 'src', 'main', 'res')
BRAND_BG = (11, 59, 120, 255)  # #0B3B78


def load_mark() -> Image.Image:
    """Prefer the in-app transparent PNG mark — same logo users see in the UI."""
    path = os.path.join(BASE, 'public', 'assets', 'logo', 'fidexapay-mark.png')
    mark = Image.open(path).convert('RGBA')
    px = mark.load()
    w, h = mark.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            # Drop leftover white/near-white plate pixels
            if a > 0 and r > 248 and g > 248 and b > 248:
                px[x, y] = (0, 0, 0, 0)
    bbox = mark.split()[-1].getbbox()
    if not bbox:
        raise RuntimeError('fidexapay-mark.png has no opaque pixels')
    mark = mark.crop(bbox)

    # Upscale once so every density is sharp (source is ~250px)
    target = 1024
    scale = target / max(mark.size)
    up = mark.resize(
        (max(1, int(mark.size[0] * scale)), max(1, int(mark.size[1] * scale))),
        Image.Resampling.LANCZOS,
    )
    master = os.path.join(BASE, 'docs', 'brand', 'fidexapay-launcher-mark.png')
    os.makedirs(os.path.dirname(master), exist_ok=True)
    up.save(master)
    print('mark', mark.size, '->', up.size, 'saved', master)
    return up


def fit_logo(canvas_size: int, logo_img: Image.Image, fill: float, bg) -> Image.Image:
    if bg is None:
        canvas = Image.new('RGBA', (canvas_size, canvas_size), (0, 0, 0, 0))
    else:
        canvas = Image.new('RGBA', (canvas_size, canvas_size), bg)
    max_side = int(canvas_size * fill)
    lw, lh = logo_img.size
    scale = min(max_side / lw, max_side / lh)
    nw, nh = max(1, int(lw * scale)), max(1, int(lh * scale))
    resized = logo_img.resize((nw, nh), Image.Resampling.LANCZOS)
    x = (canvas_size - nw) // 2
    y = (canvas_size - nh) // 2
    canvas.alpha_composite(resized, (x, y))
    return canvas


def circle_mask(im: Image.Image) -> Image.Image:
    size = im.size[0]
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(im, (0, 0))
    out.putalpha(mask)
    return out


def main() -> None:
    src = load_mark()

    fg_sizes = {
        'mipmap-mdpi': 108,
        'mipmap-hdpi': 162,
        'mipmap-xhdpi': 216,
        'mipmap-xxhdpi': 324,
        'mipmap-xxxhdpi': 432,
    }
    legacy_sizes = {
        'mipmap-mdpi': 48,
        'mipmap-hdpi': 72,
        'mipmap-xhdpi': 96,
        'mipmap-xxhdpi': 144,
        'mipmap-xxxhdpi': 192,
    }

    for folder, size in fg_sizes.items():
        d = os.path.join(OUT_DIR, folder)
        os.makedirs(d, exist_ok=True)
        # Adaptive safe zone ≈ 66% — keep the whole shield inside the mask.
        fit_logo(size, src, fill=0.72, bg=None).save(
            os.path.join(d, 'ic_launcher_foreground.png'), optimize=True
        )
        print('fg', folder, size)

    for folder, size in legacy_sizes.items():
        d = os.path.join(OUT_DIR, folder)
        full = fit_logo(size, src, fill=0.82, bg=BRAND_BG)
        full.save(os.path.join(d, 'ic_launcher.png'), optimize=True)
        circle_mask(full).save(os.path.join(d, 'ic_launcher_round.png'), optimize=True)
        print('legacy', folder, size)

    bg_xml = os.path.join(OUT_DIR, 'values', 'ic_launcher_background.xml')
    with open(bg_xml, 'w', encoding='utf-8') as f:
        f.write(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            '<resources>\n'
            '    <color name="ic_launcher_background">#0B3B78</color>\n'
            '</resources>\n'
        )
    print('DONE')


if __name__ == '__main__':
    main()
