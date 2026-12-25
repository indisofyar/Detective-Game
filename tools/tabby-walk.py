"""Draws Tabby's walk: one full stride (a step with each leg) in FRAMES even pictures.

  python3 tools/tabby-walk.py                      writes public/art/characters/walk/
  python3 tools/tabby-walk.py some/other/folder

She is cut into parts (head, coat, arms, scarf end, tail, boots) from the drawings in
tools/tabby-walk/, the parts are moved a little for each picture, and the cream paper
edge is put back round the whole of her. Every picture is made twice: eyes open, and
blinking. Picture 0 is the near foot landing; her feet pass at 1/4 and 3/4 of the way.

Needs numpy and opencv-python-headless.
"""
import sys
from pathlib import Path

import cv2
import numpy as np

FRAMES = 24
W, H = 320, 368
S = 4  # drawn this many times larger, then scaled down
HERE = Path(__file__).parent
SRC = HERE / 'tabby-walk'
CREAM = np.array([251, 245, 232], np.float32)
NAVY = (38, 42, 68)
COAT = (222, 158, 50)
EDGE = 5.2  # width of the paper edge, in px of the finished picture


def load(name):
    """A drawing without its paper edge, as floats 0..255 (RGBA), S times larger."""
    im = cv2.cvtColor(cv2.imread(str(SRC / f'{name}.png'), cv2.IMREAD_UNCHANGED), cv2.COLOR_BGRA2RGBA)
    im = cv2.resize(im, (W * S, H * S), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    rgb, a = im[..., :3], im[..., 3]
    paper = (np.abs(rgb - CREAM).max(-1) < 60) | (a < 200)
    # Only the paper that touches the outside: her eyes and muzzle are cream too.
    padded = cv2.copyMakeBorder(paper.astype(np.uint8), 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    _, labels = cv2.connectedComponents(padded, connectivity=4)
    keep = (labels[1:-1, 1:-1] != labels[0, 0]).astype(np.uint8)
    im[..., 3] = cv2.GaussianBlur(keep * 255.0, (0, 0), 1.6).astype(np.float32)
    return im


def poly(points, soft=1.5):
    """A mask 0..1 from points in px of the finished picture."""
    m = np.zeros((H * S, W * S), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(points) * S).astype(np.int32)], 255, cv2.LINE_AA)
    return cv2.GaussianBlur(m, (0, 0), soft).astype(np.float32) / 255


def cut(im, mask):
    out = im.copy()
    out[..., 3] *= mask
    return out


def hue(im):
    rgb = im[..., :3]
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    red = (r > 130) & (g < 122)
    ochre = (r > 130) & (g >= 98) & (b < 130) & ~red
    return red, ochre, r < 120


def crayon(colour, seed, strength=2.5):
    """A flat colour with the soft grain of the drawings."""
    rng = np.random.default_rng(seed)
    grain = cv2.resize(rng.normal(0, 1, (H, W)).astype(np.float32), (W * S, H * S), interpolation=cv2.INTER_CUBIC)
    out = np.empty((H * S, W * S, 4), np.float32)
    out[..., :3] = np.array(colour, np.float32) + grain[..., None] * strength
    out[..., 3] = 255
    return out


def over(base, top):
    a = top[..., 3:] / 255
    ba = base[..., 3:] / 255
    oa = a + ba * (1 - a)
    base[..., :3] = (top[..., :3] * a + base[..., :3] * ba * (1 - a)) / np.maximum(oa, 1e-4)
    base[..., 3:] = oa * 255


def move(im, pivot, degrees=0.0, shift=(0.0, 0.0), scale=(1.0, 1.0)):
    """Turns (clockwise on screen) and scales a part about a pivot, then shifts it."""
    t = np.deg2rad(degrees)
    c, s = np.cos(t), np.sin(t)
    m = np.array([[c * scale[0], -s * scale[1]], [s * scale[0], c * scale[1]]])
    p = np.array(pivot) * S
    off = p + np.array(shift) * S - m @ p
    pre = im.copy()
    pre[..., :3] *= pre[..., 3:] / 255
    out = cv2.warpAffine(pre, np.column_stack([m, off]), (im.shape[1], im.shape[0]), flags=cv2.INTER_LINEAR)
    out[..., :3] /= np.maximum(out[..., 3:] / 255, 1e-3)
    return out


def bend(im, root, degrees, reach):
    """Curls a part round its root: the further from the root, the more it turns."""
    ys, xs = np.mgrid[0:im.shape[0], 0:im.shape[1]].astype(np.float32)
    dx, dy = xs - root[0] * S, ys - root[1] * S
    t = -np.deg2rad(degrees(np.hypot(dx, dy) / (reach * S))).astype(np.float32)
    mx, my = root[0] * S + dx * np.cos(t) - dy * np.sin(t), root[1] * S + dx * np.sin(t) + dy * np.cos(t)
    pre = im.copy()
    pre[..., :3] *= pre[..., 3:] / 255
    out = cv2.remap(pre, mx, my, cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
    out[..., :3] /= np.maximum(out[..., 3:] / 255, 1e-3)
    return out


def solid(im, coat=False):
    """Carries a part's colours out over its edge, where they had mixed with the paper. With coat, scarf red goes too."""
    good = cv2.erode((im[..., 3] > 250).astype(np.uint8), np.ones((9, 9), np.uint8))
    if coat:
        rgb = im[..., :3]
        good[(rgb[..., 0] > 100) & (rgb[..., 1] < rgb[..., 0] * 0.56)] = 0
        good = cv2.erode(good, np.ones((7, 7), np.uint8))
    _, near = cv2.distanceTransformWithLabels(1 - good, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    colours = np.zeros((near.max() + 1, 3), np.float32)
    colours[near[good > 0]] = im[..., :3][good > 0]
    out = im.copy()
    out[..., :3] = colours[near]
    return out


# ------------------------------------------------------------------ the parts

def parts():
    out = load('arms-out')
    stand = load('standing')
    blink = load('blink')
    tail = load('tail')
    p = {}

    # Head and the scarf round her neck.
    neck = [(0, 0), (320, 0), (320, 160), (216, 160), (213, 171), (190, 175), (160, 176.5), (130, 174), (104, 168), (100, 150), (0, 150)]
    for name, im in (('head', stand), ('blink', blink)):
        _, ochre, _ = hue(im)
        m = poly(neck) * (1 - cv2.GaussianBlur((ochre & (np.mgrid[0:H * S, 0:W * S][0] > 150 * S)).astype(np.float32), (0, 0), 1.5))
        p[name] = cut(im, m)

    # The end of the scarf.
    red, _, _ = hue(out)
    scarf = poly([(134, 181), (159, 181), (161, 200), (162, 224), (128, 224), (131, 200)])
    red = cv2.morphologyEx(red.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    p['scarf'] = cut(out, scarf * cv2.GaussianBlur(red.astype(np.float32), (0, 0), 1.5))

    # The coat, without arms and scarf end: those places are filled in with coat.
    shape = poly([(108, 160), (212, 160), (215, 180), (218, 215), (223, 252), (229.5, 286), (206, 300), (184, 302.5), (179, 287),
                  (173, 305), (140, 304), (110, 299), (85.5, 288), (93, 262), (100, 225), (105, 190)])
    hide = poly([(60, 150), (118, 150), (127, 195), (125, 206), (109, 254), (102, 272), (60, 275)]) > 0.1
    hide |= poly([(209, 150), (290, 150), (290, 280), (229, 262), (221, 240), (215, 205)]) > 0.1
    hide |= cv2.dilate(p['scarf'][..., 3], np.ones((13, 13))) > 10
    hide |= (np.mgrid[0:H * S, 0:W * S][0] < 178 * S) | (out[..., 3] < 250) & (np.mgrid[0:H * S, 0:W * S][0] < 270 * S)
    _, _, dark = hue(out)
    out = solid(out, coat=True)
    plain = crayon(COAT, 3)
    k = cv2.GaussianBlur(hide.astype(np.float32), (0, 0), 5)[..., None]
    k = np.maximum(k, hide[..., None])
    coat = out.copy()
    coat[..., :3] = out[..., :3] * (1 - k) + plain[..., :3] * k
    coat[..., 3] = shape * 255 * np.where((np.mgrid[0:H * S, 0:W * S][0] > 270 * S), 1 - dark, 1)
    p['coat'] = coat

    # The near arm, in front of the coat. The tail is out of its way in this drawing.
    arm = poly([(104, 172), (113, 170), (124, 175), (130, 184), (127.5, 204), (122.5, 231), (117, 247), (113, 262), (109, 272),
                (92, 273), (78, 264), (74, 240), (82, 205), (92, 184)])
    _, _, dark = hue(stand)
    ys, xs = np.mgrid[0:H * S, 0:W * S] / S
    below = ys > 243 + (xs - 77) * 0.16  # under the cuff there is only her paw
    p['near'] = cut(solid(stand), arm * cv2.GaussianBlur(np.where(below & ~dark, 0, 1).astype(np.float32), (0, 0), 1.5))

    # The far arm, behind it.
    far = cut(out, poly([(205, 180), (222, 180), (290, 215), (290, 275), (232, 262), (222, 240), (215, 205)]))
    root = crayon(COAT, 5)
    root[..., 3] = poly([(196, 176), (209, 177), (219, 188), (226, 200), (232, 245), (222, 238), (206, 200)]) * 255
    over(root, far)
    p['far'] = root

    # The tail, with a stub that stays hidden behind the coat.
    _, _, dark = hue(tail)
    t = cut(solid(tail), poly([(0, 165), (72, 165), (72, 240), (92, 256), (90, 284), (0, 284)]) * dark)
    stub = crayon(NAVY, 7)
    stub[..., 3] = poly(ellipse(97, 269, 16, 9)) * 255
    over(stub, t)
    p['tail'] = stub

    # One boot, standing flat. Its ankle is at BOOT.
    p['boot'] = cut(solid(stand), poly([(108, 317), (122, 315.5), (153, 317.5), (153, 340), (160, 345), (160, 364), (108, 364)]))
    return p


def ellipse(x, y, rx, ry):
    a = np.linspace(0, 2 * np.pi, 48)
    return np.column_stack([x + rx * np.cos(a), y + ry * np.sin(a)])


# ------------------------------------------------------------------ the walks

TAU = 2 * np.pi
BOOT = (133.0, 322.0)
SIDE, TOP = 40, 52  # room added round the drawings, for a stretch or a lean

STYLES = {
    # stance: the part of a stride each foot is on the floor. Under a half she leaves the floor between steps.
    # rise: how much higher she stands than in the drawings, so more of her legs shows.
    'stroll': dict(frames=24, stance=0.5, step=50, lift=15, land=-20, off=30, rise=5, bob=4.5, lean=2.5, arms=17, far=20,
                   tail=9, curl=8, shear=4.5, nod=2.2, squash=0.018, twist=2.0),
    'trot': dict(frames=24, stance=0.33, step=50, lift=24, land=-14, off=38, rise=7, bob=7, lean=5, arms=27, far=30,
                 tail=14, curl=16, shear=7, nod=3.5, squash=0.05, twist=2.5),
    'storybook': dict(frames=8, stance=0.42, step=52, lift=22, land=-26, off=36, rise=7, bob=7, lean=5, arms=31, far=34,
                      tail=13, curl=12, shear=6, nod=4, squash=0.032, twist=3),
}


def grow(im):
    return cv2.copyMakeBorder(im, TOP * S, 0, SIDE * S, SIDE * S, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))


def at(x, y):
    return x + SIDE, y + TOP


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def foot(k, phase):
    """Where a foot is: how far forward (-1..1), how high, and how far its toe points down."""
    f, d = phase % 1, k['stance']
    if f < d:  # on the floor, going back under her at an even speed
        u = f / d
        return 1 - 2 * u, 0.0, k['land'] * (1 - smooth(u / 0.25)) + k['off'] * smooth((u - 0.62) / 0.38)
    u = (f - d) / (1 - d)  # in the air: it leaves and lands at the speed of the floor
    m = -2 / d * (1 - d) * 0.6
    x = (2 * u**3 - 3 * u**2 + 1) * -1 + (u**3 - 2 * u**2 + u) * m + (-2 * u**3 + 3 * u**2) + (u**3 - u**2) * m
    toe = k['off'] * (1 - smooth(u * 1.5)) * (1 + 0.5 * np.sin(np.pi * u)) + k['land'] * smooth((u - 0.45) / 0.5)
    return x, np.sin(np.pi * u ** 0.85) * k['lift'], toe


def leg(k, boot, hip, centre, phase, shade, seed):
    x, up, toe = foot(k, phase)
    base = np.array(at(*BOOT))
    ankle = np.array([centre + SIDE + x * k['step'], base[1] - up])
    # A turned boot still touches the floor and doesn't go through it: it turns about its toe or its heel.
    pivot = np.array(at(153.0, 357.0) if toe > 0 else at(116.0, 357.0))
    t = np.deg2rad(toe)
    arm = base - pivot
    ankle += (np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]]) @ arm - arm) * np.array([0.35, 1])
    layer = grow(crayon(NAVY, seed))
    layer[..., :3] = np.where(layer[..., 3:] > 0, layer[..., :3], np.array(NAVY, np.float32))
    mask = np.zeros(layer.shape[:2], np.uint8)
    hip = np.array(hip)
    knee = (hip + ankle) / 2 + np.array([6 + up * 0.6, 0])
    for a in np.linspace(0, 1, 50):
        q = (1 - a) ** 2 * hip + 2 * a * (1 - a) * knee + a * a * (ankle + np.array([0, 3]))
        cv2.circle(mask, tuple(int(round(v * S)) for v in q), int((19 - 3 * a) * S), 255, -1, cv2.LINE_AA)
    layer[..., 3] = cv2.GaussianBlur(mask, (0, 0), 1.5)
    over(layer, move(boot, base, toe, ankle - base))
    layer[..., :3] *= shade
    return layer


def sway(im, x):
    """Swings the hem of the coat: nothing at the neck, more and more towards the bottom."""
    ys, xs = np.mgrid[0:im.shape[0], 0:im.shape[1]].astype(np.float32)
    r = np.clip((ys / S - TOP - 190) / 110, 0, 1.3)
    pre = im.copy()
    pre[..., :3] *= pre[..., 3:] / 255
    out = cv2.remap(pre, (xs - r**1.6 * x * S).astype(np.float32), ys, cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
    out[..., :3] /= np.maximum(out[..., 3:] / 255, 1e-3)
    return out


def paper(img):
    """Puts the cream paper edge back round her and scales the picture down."""
    solid = (img[..., 3] > 128).astype(np.uint8)
    d = cv2.distanceTransform(1 - solid, cv2.DIST_L2, 5) / S
    edge = np.clip((EDGE - d) * S / 2 + 0.5, 0, 1)
    # Little holes between her parts are paper too.
    n, labels, stats, _ = cv2.connectedComponentsWithStats((edge < 0.5).astype(np.uint8), connectivity=4)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] < 60 * S * S:
            edge[labels == i] = 1
    a = img[..., 3:] / 255
    out = np.empty_like(img)
    out[..., :3] = img[..., :3] * a + CREAM * (1 - a)
    out[..., 3] = np.maximum(edge, a[..., 0])
    out[..., :3] *= out[..., 3:]
    small = cv2.resize(out, (W + 2 * SIDE, H + TOP), interpolation=cv2.INTER_AREA)
    small[..., :3] /= np.maximum(small[..., 3:], 1e-3)
    small[..., 3] *= 255
    return small.clip(0, 255).round().astype(np.uint8)


def frame(k, p, phase, blinking):
    """phase 0..1 through the stride; 0 is the near foot landing in front."""
    one = lambda late=0.0: np.cos(TAU * (phase - late))  # once a stride
    two = lambda late=0.0: np.cos(2 * TAU * (phase - late))  # once a step
    # Lowest just after a landing (or, if she leaves the floor, halfway through a foot's time on it).
    low = k['stance'] / 2 if k['stance'] < 0.4 else 0.07
    drop = k['bob'] * two(low) - k['rise']
    q = k['squash'] * two(low)

    back = np.zeros_like(p['coat'])
    over(back, bend(p['tail'], at(92, 268), lambda r: k['tail'] * one(0.2) * r + k['curl'] * two(low + 0.13) * r * r, 95))
    over(back, move(p['far'], at(208, 184), 14 - k['far'] * one(0.03)))
    front = np.zeros_like(back)
    over(front, sway(move(p['coat'], at(160, 175), k['twist'] * 0.5 * one(0.1)), -k['shear'] * one(0.14) * 0.6 - k['shear'] * 0.4))
    over(front, move(p['scarf'], at(148, 181), 8 + k['nod'] * 3 * two(low + 0.13), (0, -6)))
    over(front, move(p['near'], at(110, 184), -6 + k['arms'] * one(0.03)))
    # Her head is heavy: it comes down a little after her body, and rocks.
    head = k['bob'] * 0.35 * two(low + 0.07)
    over(front, move(p['blink' if blinking else 'head'], at(159, 170), k['twist'] * 0.6 * one(0.12) + k['nod'] * two(low + 0.09) * 0.6, (0, 4.5 + head)))

    hip = at(158, 292)
    whole = lambda im: move(im, hip, k['lean'] + k['twist'] * 0.3 * one(0.05), (0, drop), (1 + q * 0.8, 1 - q))
    img = whole(back)
    y = 286 + TOP + drop
    over(img, leg(k, p['boot'], (166 + SIDE, y), 166, phase + 0.5, 0.86, 11))
    over(img, leg(k, p['boot'], (149 + SIDE, y), 149, phase, 1, 12))
    over(img, whole(front))
    return paper(img)


def main():
    root = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / 'public/art/characters'
    p = {name: grow(im) for name, im in parts().items()}
    for style in sys.argv[2:] or STYLES:
        k = STYLES[style]
        dest = root / f'walk-{style}'
        dest.mkdir(parents=True, exist_ok=True)
        for i in range(k['frames']):
            for blinking in (False, True):
                name = f'tabby-walk-{i + 1:02d}{"-blink" if blinking else ""}.webp'
                im = cv2.cvtColor(frame(k, p, i / k['frames'], blinking), cv2.COLOR_RGBA2BGRA)
                cv2.imwrite(str(dest / name), im, [cv2.IMWRITE_WEBP_QUALITY, 92])


if __name__ == '__main__':
    main()
