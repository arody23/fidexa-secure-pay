"""
Build Android splash_logo.png from the original FidexaPay mark.

Rules:
- Never strip white pixels (lock + inner shield outline must stay).
- White canvas so Android 12's circular icon mask blends with the splash.
- Logo kept small and centered with padding (no crop / no adaptive inset).
"""
from __future__ import annotations

import os

from PIL import Image

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
# Original mark (transparent outside, whites preserved inside).
SRC = os.path.join(BASE, "public", "assets", "logo", "fidexapay-mark.png")
OUT = os.path.join(
    BASE, "android", "app", "src", "main", "res", "drawable", "splash_logo.png"
)

# Android 12 splash icon is circular; keep artwork well inside the safe zone.
SIDE = 864
# ~38% of canvas → smaller mark, generous padding, no edge clipping.
LOGO_FRACTION = 0.38


def main() -> None:
    mark = Image.open(SRC).convert("RGBA")
    bbox = mark.getbbox()
    if not bbox:
        raise SystemExit(f"no logo pixels in {SRC}")
    mark = mark.crop(bbox)

    canvas = Image.new("RGBA", (SIDE, SIDE), (255, 255, 255, 255))
    max_side = max(1, int(SIDE * LOGO_FRACTION))
    scale = min(max_side / mark.size[0], max_side / mark.size[1])
    nw = max(1, int(mark.size[0] * scale))
    nh = max(1, int(mark.size[1] * scale))
    resized = mark.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas.alpha_composite(resized, ((SIDE - nw) // 2, (SIDE - nh) // 2))

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    canvas.save(OUT, optimize=True)
    print("wrote", OUT, canvas.size, "logo", (nw, nh), "from", SRC)


if __name__ == "__main__":
    main()
