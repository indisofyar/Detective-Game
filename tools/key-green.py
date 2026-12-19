import sys, numpy as np
from PIL import Image, ImageFilter
src, out, maxh = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = np.array(Image.open(src).convert('RGB')).astype(float)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
# greenness: how much green exceeds the other channels
gness = g - np.maximum(r, b)
alpha = np.clip(1 - (gness - 40) / 80, 0, 1)  # >120 = fully transparent, <40 = opaque
# despill: pull green down to max(r,b) where it dominates
spill = np.clip(gness, 0, None)
im[..., 1] = np.where(gness > 0, np.maximum(r, b) + spill * 0.15, g)
a = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
rgba = Image.fromarray(im.clip(0, 255).astype(np.uint8)); rgba.putalpha(a)
arr = np.array(rgba)
# drop tiny signature marks near the bottom-right corner
h, w = arr.shape[:2]
if len(sys.argv) > 4: arr[int(h*0.9):, int(w*0.78):, 3] = 0
rgba = Image.fromarray(arr)
bbox = rgba.getbbox(); rgba = rgba.crop(bbox)
if rgba.height > maxh:
    rgba = rgba.resize((round(rgba.width * maxh / rgba.height), maxh), Image.LANCZOS)
rgba.save(out, optimize=True)
print(out, rgba.size)
