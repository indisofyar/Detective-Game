"""Makes the main entrance long: splices four more rows of tiles, and the wall behind them, into the painting of the square room.

  python3 tools/long-foyer.py public/art/backgrounds/mall-entrance.jpg public/art/backgrounds/foyer.jpg

Needs Pillow and numpy.
"""
import sys

import numpy as np
from PIL import Image, ImageFilter

K = 1.05  # painting px for each stage px
TILES = 4 / 7  # how much longer, in floor units: the room is 7 tiles across
DX, DY = round(TILES * 493 * K), round(TILES * 165 * K)
CUT = 742  # painting x between the mirrored column and the shutters

src = Image.open(sys.argv[1]).convert('RGB')
w, h = src.size
W, H = w + DX, h + DY
paper = src.getpixel((8, 8))
near = Image.new('RGB', (W, H), paper)
near.paste(src, (0, 0))
far = Image.new('RGB', (W, H), paper)
far.paste(src, (DX, DY))

y, x = np.mgrid[0:H, 0:W].astype(np.float32)
sx, sy = x / K, y / K
a, b = (sx - 640) / 493, (sy - 325) / 165
u, v = (a + b) / 2, (b - a) / 2

# The new stretch of wall: the average of the plain strip beside the column at each height, with brush marks over it
lo, hi = 708, 762
px = np.array(src).astype(np.float32)
slope = 165 / 493
rows = np.arange(-60, h)
cols = np.arange(lo, hi)
at = np.clip(rows[:, None] + (cols - lo)[None] * slope, 0, h - 1).astype(int)
profile = px[at, cols[None]].mean(1)
level = np.clip(np.round(y - (x - lo) * slope), -60, h - 1).astype(int) + 60
rng = np.random.default_rng(4)
marks = Image.fromarray((rng.random((H // 5, W // 40)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC).rotate(-14).filter(ImageFilter.GaussianBlur(1))
grain = (np.array(marks).astype(np.float32) - 127) * 0.04
colour = profile[level]
bare = colour.mean(-1) > 190  # the paper above the wall
soft = np.where(bare[..., None], paper, np.clip(colour + grain[..., None], 0, 255)).astype(np.uint8)

out = np.array(near)
wall = (v < 0.035) & (x >= CUT)
out[wall] = soft[wall]
past = np.where(v < 0.035, x >= CUT + DX, u >= 1 / 7 + TILES)
out[past] = np.array(far)[past]
# Soften both joins in the wall
for join in (CUT, CUT + DX):
    old, new = (near, soft) if join == CUT else (soft, far)
    k = np.clip((x - join + 14) / 28, 0, 1)[..., None]
    mix = (np.array(old) * (1 - k) + np.array(new) * k).astype(np.uint8)
    band = (v < 0.0) & (np.abs(x - join) < 14)
    out[band] = mix[band]
im = Image.fromarray(out)
im.save(sys.argv[2], quality=90)
print(im.size, 'stage', W / K, H / K)
