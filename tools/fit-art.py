"""Fits a generated picture to the exact size of the game file it replaces.

  python3 tools/fit-art.py raw.png public/art/b3/dj-deck.png

The target must already exist (the stand-in or an older painting): its size is
the size the game expects. What happens depends on the target:

  backgrounds/*.jpg   centre-cropped to the target's shape, then scaled
  b3/*.png (props)    green screen cut out, trimmed, scaled to fill edge to edge;
                      refused if its shape is more than 8% off, since it would look squashed
  characters/*.png    green screen cut out, trimmed, scaled to fit, standing on the bottom edge
  figures/*.webp      the same, with the cream sticker outline of the room standees added

Needs Pillow and numpy.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def cut_out(im):
    """Removes a flat #00FF00 background, unless the picture already has transparency."""
    if im.mode == 'RGBA' and im.getextrema()[3][0] < 250:
        return im
    a = np.array(im.convert('RGB')).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    green = g - np.maximum(r, b)
    alpha = np.clip(1 - (green - 40) / 80, 0, 1)
    a[..., 1] = np.where(green > 40, np.maximum(r, b), g)  # no green fringe; soft greens in the art stay
    mask = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    out = Image.fromarray(a.clip(0, 255).astype(np.uint8)).convert('RGBA')
    out.putalpha(mask)
    return out


def sticker(im, w, h, edge=6):
    """Fits a character on a w x h canvas with a cream outline all the way round."""
    k = min((w - edge * 2) / im.width, (h - edge * 2) / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    canvas = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    canvas.paste(im, ((w - im.width) // 2, h - edge - im.height))
    shape = canvas.getchannel('A').filter(ImageFilter.MaxFilter(edge * 2 + 1)).filter(ImageFilter.GaussianBlur(1))
    backing = Image.new('RGBA', (w, h), (251, 245, 232, 255))
    backing.putalpha(shape)
    return Image.alpha_composite(backing, canvas)


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    src, dest = Path(sys.argv[1]), Path(sys.argv[2])
    if not dest.exists():
        sys.exit(f'{dest} does not exist, so there is no size to match. Check the path.')
    w, h = Image.open(dest).size
    im = Image.open(src)

    if dest.suffix == '.jpg':
        im = im.convert('RGB')
        k = max(w / im.width, h / im.height)
        im = im.resize((max(w, round(im.width * k)), max(h, round(im.height * k))), Image.LANCZOS)
        x, y = (im.width - w) // 2, (im.height - h) // 2
        im.crop((x, y, x + w, y + h)).save(dest, quality=90)
    else:
        im = cut_out(im)
        box = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
        if not box:
            sys.exit('Nothing left after cutting out the background.')
        im = im.crop(box)
        if dest.parent.name == 'figures':
            sticker(im, w, h).save(dest, quality=90)
            print(f'{dest}  {w} x {h}')
            return
        if dest.parent.name == 'characters':
            k = min(w / im.width, h / im.height)
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            canvas = Image.new('RGBA', (w, h), (0, 0, 0, 0))
            canvas.paste(im, ((w - im.width) // 2, h - im.height))
            im = canvas
        else:
            off = (im.width / im.height) / (w / h) - 1
            if abs(off) > 0.08:
                sys.exit(f'Wrong shape: {im.width}x{im.height} after trimming, but {dest.name} is {w}x{h} '
                         f'({off:+.0%} too {"wide" if off > 0 else "tall"}). Generate it again closer to that shape.')
            im = im.resize((w, h), Image.LANCZOS)
        im.save(dest, optimize=True)
    print(f'{dest}  {w} x {h}')


main()
