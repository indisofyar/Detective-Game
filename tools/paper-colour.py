#!/usr/bin/env python3
"""Changes the bare paper round a room painting to another colour, brush edges and all.

    python3 tools/paper-colour.py '#e6b497' in.jpg out.jpg
    python3 tools/paper-colour.py '#e6b497' left.jpg right.jpg out-left.jpg out-right.jpg

--below-pink also paints plain paper under the mall floor's pink border, over the
bits of tile that spill past it. Two paintings are treated as two halves of one, left then right. The paper is
whatever paper-coloured pixels can be reached from the picture's outside edge, so
cream things inside the room keep their colour. Needs numpy, scipy and pillow.
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd


def recolour(a, colour):
    paper = np.median(np.concatenate([a[:12, :12].reshape(-1, 3), a[-12:, :12].reshape(-1, 3), a[:12, -12:].reshape(-1, 3)]), 0)
    near = np.abs(a - paper).max(2) < 20
    lab, _ = nd.label(near)
    rim = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bare = np.isin(lab, rim[rim > 0])
    # The solid room, well inside its ragged edge
    solid = nd.binary_opening(~bare, iterations=6)
    parts, n = nd.label(solid)
    solid = nd.binary_fill_holes(parts == 1 + np.argmax(nd.sum(solid, parts, range(1, n + 1))))
    inner = nd.binary_erosion(solid, iterations=14)
    # How much of each pixel near the edge is paint, going by the nearest solid paint
    iy, ix = nd.distance_transform_edt(~inner, return_distances=False, return_indices=True)
    paint = nd.gaussian_filter(a, (5, 5, 0))[iy, ix]
    v = paint - paper
    cover = np.clip((((a - paper) * v).sum(2) / np.maximum((v * v).sum(2), 1) - 0.03) / 0.75, 0, 1)
    cover[inner | (solid & (nd.distance_transform_edt(~bare) > 26))] = 1
    return np.clip(a + (1 - cover)[..., None] * (colour - paper), 0, 255).round().astype(np.uint8)


def below_pink(a, colour):
    f = a.astype(int)
    pink = (f[..., 0] - f[..., 1] > 45) & (f[..., 2] > f[..., 1] + 4)
    pink[:a.shape[0] // 2] = False
    pink = nd.binary_opening(pink, iterations=3)
    # The border is a convex shape, so its foot is the hull of the lowest pink pixels
    hull = []
    for x in np.flatnonzero(pink.any(0)):
        p = (int(x), int(np.flatnonzero(pink[:, x])[-1]))
        while len(hull) > 1 and (hull[-1][1] - hull[-2][1]) * (p[0] - hull[-2][0]) <= (p[1] - hull[-2][1]) * (hull[-1][0] - hull[-2][0]):
            hull.pop()
        hull.append(p)
    xs, ys = zip(*hull)
    for x in range(xs[0], xs[-1] + 1):
        a[int(np.interp(x, xs, ys)) + 3:, x] = colour


def main():
    below = '--below-pink' in sys.argv
    if below:
        sys.argv.remove('--below-pink')
    colour = np.array([int(sys.argv[1].lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
    files = sys.argv[2:]
    ins, outs = files[:len(files) // 2], files[len(files) // 2:]
    halves = [np.asarray(Image.open(f).convert('RGB')).astype(np.float32) for f in ins]
    done = recolour(np.concatenate(halves, 1), colour)
    if below:
        below_pink(done, colour)
    x = 0
    for h, f in zip(halves, outs):
        Image.fromarray(done[:, x:x + h.shape[1]]).save(f, quality=90)
        x += h.shape[1]


main()
