"""Splash mark only: shield PNG, no extra colored plate."""
import os
from PIL import Image

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
src_path = os.path.join(
    BASE, 'android', 'app', 'src', 'main', 'res', 'mipmap-xxxhdpi', 'ic_launcher_foreground.png'
)
mark = Image.open(src_path).convert('RGBA')
px = mark.load()
w, h = mark.size
for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        if a < 20 or (r > 245 and g > 245 and b > 245):
            px[x, y] = (0, 0, 0, 0)
bbox = mark.split()[-1].getbbox()
if not bbox:
    raise SystemExit('no logo pixels')
mark = mark.crop(bbox)
# Square canvas, logo ~78% so the Android 12 circle mask does not clip it
# and there is no second background disc.
side = 432
canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
max_side = int(side * 0.78)
scale = min(max_side / mark.size[0], max_side / mark.size[1])
nw, nh = max(1, int(mark.size[0] * scale)), max(1, int(mark.size[1] * scale))
resized = mark.resize((nw, nh), Image.Resampling.LANCZOS)
canvas.alpha_composite(resized, ((side - nw) // 2, (side - nh) // 2))
out = os.path.join(BASE, 'android', 'app', 'src', 'main', 'res', 'drawable', 'splash_logo.png')
canvas.save(out)
print('wrote', out, canvas.size)
