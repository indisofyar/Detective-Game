"""Hangs the Mona Lizard everywhere it is seen: the newspaper, the mended case and the galleon.

    python3 tools/mona-lizard.py tools/mona-lizard.jpeg

The painting (made in Gemini) is square and has no frame. Each picture keeps its own
frame, shadow and light, and only what is inside the frame is replaced. Run it on
pictures that already have a painting in the same place.
"""
import sys

from PIL import Image, ImageDraw, ImageFilter

ART = 'public/art/'
art = Image.open(sys.argv[1]).convert('RGB')
W = art.width


def cut(zoom, wide, high, cx=0.5, top=0.0):
    """The part of the painting `zoom` of its height, in the shape of a hole wide x high, at 1:1."""
    h = zoom
    w = h * wide / high
    if w > 1:
        w, h = 1, high / wide
    x = min(max(cx - w / 2, 0), 1 - w)
    y = min(top, 1 - h)
    box = [round(v * W) for v in (x, y, x + w, y + h)]
    return art.crop(box).resize((wide, high), Image.LANCZOS)


def framed(box, zoom, edge):
    """The painting for a hole at box, with the frame's shadow along its top and left."""
    wide, high = box[2] - box[0], box[3] - box[1]
    p = cut(zoom, wide, high, cx=0.52, top=0.015)
    light = Image.new('L', (wide, high), 120)
    ImageDraw.Draw(light).rectangle([edge, edge, wide, high], fill=255)
    light = light.filter(ImageFilter.GaussianBlur(edge / 7))
    return Image.composite(p, Image.blend(p, Image.new('RGB', p.size, '#2b1c22'), 0.75), light)


def newspaper():
    f = ART + 'closeups/newspaper.jpg'
    im = Image.open(f).convert('RGB')
    box = (803, 266, 1186, 632)
    im.paste(framed(box, 0.95, 8), box[:2])
    im.save(f, quality=90)


def case():
    f = ART + 'mall/case-restored.png'
    im = Image.open(f).convert('RGBA')
    box = (144, 122, 445, 449)
    p = framed(box, 0.95, 7)
    # The glass catches the light in the top left corner.
    glint = Image.new('L', p.size, 0)
    ImageDraw.Draw(glint).polygon([(0, 0), (36, 0), (0, 36)], fill=60)
    p.paste(Image.new('RGB', p.size, '#dfeaf0'), (0, 0), glint)
    im.paste(p, box[:2])
    im.save(f, optimize=True)


def galleon():
    f = ART + 'closeups/galleon-open.jpg'
    im = Image.open(f).convert('RGB')
    # The painted side of the canvas, between its bare edge, the roll and the curling corner.
    hole = [(520, 493), (570, 499.5), (620, 505.5), (670, 511), (730, 514.5), (776, 516), (750, 532), (730, 543),
            (710, 555), (690, 566), (670, 574.5), (650, 582), (630, 587), (610, 590), (570, 593), (519, 596),
            (527, 580), (531, 560), (532, 535), (528, 512)]
    k = 4
    x0, y0, x1, y1 = 500, 480, 790, 610
    mask = Image.new('L', ((x1 - x0) * k, (y1 - y0) * k), 0)
    ImageDraw.Draw(mask).polygon([((x - x0) * k, (y - y0) * k) for x, y in hole], fill=255)
    size = 262 * k
    # Past the painting's right edge, its own background carries on.
    bare = art.resize((16, 16), Image.BOX).getpixel((15, 2))
    big = art.resize((size, size), Image.LANCZOS).rotate(-4, Image.BICUBIC, center=(0, 0), fillcolor=bare)
    sheet = Image.new('RGB', mask.size, bare)
    sheet.paste(big, (-8 * k, -27 * k))
    # Round the canvas: darker where it rolls away along the top, and in the hull's shadow.
    shade = Image.new('L', mask.size, 0)
    d = ImageDraw.Draw(shade)
    edge = [((x - x0) * k, (y - y0) * k) for x, y in hole]
    d.line(edge[:6], fill=170, width=16 * k)
    d.line(edge[5:16], fill=130, width=9 * k)
    shade = shade.filter(ImageFilter.GaussianBlur(5 * k))
    sheet = Image.composite(Image.blend(sheet, Image.new('RGB', sheet.size, '#3a2a30'), 0.6), sheet, shade)
    small = (x1 - x0, y1 - y0)
    im.paste(sheet.resize(small, Image.LANCZOS), (x0, y0), mask.resize(small, Image.LANCZOS))
    im.save(f, quality=90)


newspaper()
case()
galleon()
