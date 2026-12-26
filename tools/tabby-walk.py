"""Makes Tabby's walk pictures from the sheet painted in Gemini, tools/tabby-walk.jpeg.

  python3 tools/tabby-walk.py                      writes public/art/characters/walk/
  python3 tools/tabby-walk.py some/other/folder

The sheet holds six poses of one step on green: landing, weight down, foot lifting, feet
passing, knee up, reaching. They are cut out, lined up by the head and given the cream
paper edge. ORDER plays them as one full stride (a step with each leg). Her legs look the
same from the side, so the second step reuses the poses of the first. Every picture is
made twice: eyes open, and blinking. Her feet come together at 1/4 and 3/4 of the stride.

Needs numpy and opencv-python-headless.
"""
import sys
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
SHEET = HERE / 'tabby-walk.jpeg'
OUT = HERE.parent / 'public/art/characters/walk'

ORDER = [1, 2, 3, 5, 6, 2, 3, 5]
DIP = {1: 5, 2: 8, 6: 5}  # how far her body sinks over her legs in a pose, in sheet px

W, H = 400, 420
SCALE = 0.552  # sheet px to picture px; keeps her as big as the standing picture
CENTRE_X = 430  # the middle of her body in the first pose
FOOT_GAP = 7  # room under her feet, for the paper edge
EDGE = 5.2
CREAM = np.array([251, 245, 232], np.float32)
GREEN = np.array([10, 254, 8], np.float32)
LID = np.array([12, 13, 24], np.float32)
# The game sways her tail, so it is lowered a little to leave a clear gap under her scarf.
TAIL_ROOT = (143, 325)
TAIL_DROP = 7  # degrees
FINE = 2  # pictures are put together at this many times their size


def cut_out(bgr):
    """One pose as RGBA floats (0..255), without its green background."""
    rgb = bgr[..., ::-1].astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    extra = g - np.maximum(r, b)
    alpha = np.clip(1 - (extra - 30) / 110, 0, 1)

    clean = rgb.copy()
    clean[..., 1] = np.minimum(g, np.maximum(r, b))
    # Take the green back out of the half-covered pixels at the outline.
    a = alpha[..., None]
    unmixed = (rgb - GREEN * (1 - a)) / np.maximum(a, 0.05)
    unmixed[..., 1] = np.minimum(unmixed[..., 1], np.maximum(unmixed[..., 0], unmixed[..., 2]))
    clean = np.where((a > 0.02) & (a < 0.98), unmixed, clean).clip(0, 255)

    # Drop specks.
    n, label, stats, _ = cv2.connectedComponentsWithStats((alpha > 0.5).astype(np.uint8))
    big = [i for i in range(1, n) if stats[i, 4] > 400]
    keep = cv2.dilate(np.isin(label, big).astype(np.uint8), np.ones((5, 5), np.uint8))
    return np.dstack([clean, alpha * keep * 255])


def shift(img, dx, dy):
    return cv2.warpAffine(img, np.float32([[1, 0, dx], [0, 1, dy]]), (img.shape[1], img.shape[0]))


def premultiplied(img):
    out = img.copy()
    out[..., :3] *= out[..., 3:] / 255
    return out


def read_poses():
    """The six poses, moved so that every head is where the first one is."""
    sheet = cv2.imread(str(SHEET))
    h, w = sheet.shape[:2]
    cells = [divmod(i, 3) for i in range(6)]
    poses = [cut_out(sheet[y * h // 2:(y + 1) * h // 2, x * w // 3:(x + 1) * w // 3]) for y, x in cells]

    top = np.where((poses[0][..., 3] > 128).any(1))[0][0]
    cols = np.where((poses[0][top:top + 270, :, 3] > 128).any(0))[0]
    left = cols[0]
    flat = [premultiplied(p)[..., :3].astype(np.uint8) for p in poses]
    head = flat[0][top:top + 270, left:cols[-1] + 1]
    lined_up = []
    for pose, f in zip(poses, flat):
        x, y = cv2.minMaxLoc(cv2.matchTemplate(f, head, cv2.TM_CCOEFF_NORMED))[3]
        lined_up.append(shift(pose, left - x, top - y))
    return lined_up


def split(pose):
    """(body, legs), premultiplied. Legs are the dark parts below the coat that reach the floor."""
    ys, xs = np.mgrid[0:pose.shape[0], 0:pose.shape[1]]
    r, b = pose[..., 0], pose[..., 2]
    coat = (r > 120) & (r > b * 1.5)
    low = (((ys > 556) & (xs > 322)) | (ys > 585)) & ~coat & (pose[..., 3] > 8)
    low = cv2.morphologyEx(low.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    _, label = cv2.connectedComponents(low, connectivity=4)
    on_floor = np.setdiff1d(np.unique(label[640:]), [0])
    legs = (np.isin(label, on_floor) | (ys > 612)).astype(np.float32)
    legs = cv2.GaussianBlur(legs, (0, 0), 1)[..., None]
    p = premultiplied(pose)
    return p * (1 - legs), p * legs


def close_eye(pose):
    pose = pose.copy()
    ys, xs = np.mgrid[0:pose.shape[0], 0:pose.shape[1]]
    white = (pose[..., :3].min(-1) > 195) & (pose[..., 3] > 200) & (ys < 270)
    n, _, stats, centres = cv2.connectedComponentsWithStats(white.astype(np.uint8))
    # The eye is the leftmost white patch; the other is her muzzle.
    eye = min((i for i in range(1, n) if stats[i, 4] > 300), key=lambda i: centres[i][0])
    x, y, w, h = stats[eye, :4]
    cx, cy = x + w / 2, y + h / 2

    # Cover it with the fur beside it, then draw the lid.
    cover = ((xs - cx) / (w / 2 + 7)) ** 2 + ((ys - cy) / (h / 2 + 7)) ** 2 < 1
    cover = cv2.GaussianBlur(cover.astype(np.float32), (0, 0), 1.5)[..., None]
    fur = np.roll(pose[..., :3], int(w + 30), axis=1)
    pose[..., :3] = pose[..., :3] * (1 - cover) + fur * cover

    t = np.linspace(0, np.pi, 30)
    curve = np.column_stack([cx + np.cos(t) * w * 0.46, cy + 5 + np.sin(t) * h * 0.2])
    lid = np.zeros(pose.shape[:2], np.uint8)
    cv2.polylines(lid, [np.round(curve * 16).astype(np.int32)], False, 255, 6, cv2.LINE_AA, 4)
    lid = cv2.GaussianBlur(lid.astype(np.float32) / 255, (0, 0), 1)[..., None]
    pose[..., :3] = pose[..., :3] * (1 - lid) + LID * lid
    return pose


def lower_tail(big):
    """Turns the tail down round its root, in an RGBA premultiplied picture at FINE size."""
    ys, xs = np.mgrid[0:H * FINE, 0:W * FINE].astype(np.float32) / FINE
    tail = (xs < 146) & (ys > np.where(xs < 100, 240, 250)) & (ys < 345)
    layer = big * tail[..., None]
    dx, dy = xs - TAIL_ROOT[0], ys - TAIL_ROOT[1]
    bend = np.clip((np.hypot(dx, dy) - 5) / 60, 0, 1)
    a = np.radians(TAIL_DROP) * bend * bend * (3 - 2 * bend)
    from_x = TAIL_ROOT[0] + dx * np.cos(a) - dy * np.sin(a)
    from_y = TAIL_ROOT[1] + dx * np.sin(a) + dy * np.cos(a)
    layer = cv2.remap(layer, (from_x * FINE).astype(np.float32), (from_y * FINE).astype(np.float32), cv2.INTER_LINEAR)
    rest = big * ~tail[..., None]
    return rest + layer * (1 - rest[..., 3:] / 255)


def picture(pose, dip, blinking):
    body, _ = split(close_eye(pose) if blinking else pose)
    _, legs = split(pose)
    body = shift(body, 0, dip)
    whole = body + legs * (1 - body[..., 3:] / 255)

    floor = np.where((whole[..., 3] > 128).any(1))[0][-1] + 1
    s = SCALE * FINE
    place = np.float32([[s, 0, W / 2 * FINE - CENTRE_X * s], [0, s, (H - FOOT_GAP) * FINE - floor * s]])
    big = cv2.warpAffine(cv2.GaussianBlur(whole, (0, 0), 0.5), place, (W * FINE, H * FINE))

    big = lower_tail(big)

    # The paper edge, with small gaps between her parts filled in.
    alpha = big[..., 3] / 255
    away = cv2.distanceTransform((alpha < 0.5).astype(np.uint8), cv2.DIST_L2, 5) / FINE
    paper = np.clip((EDGE - away) * FINE / 2 + 0.5, 0, 1)
    n, label, stats, _ = cv2.connectedComponentsWithStats((paper < 0.5).astype(np.uint8), connectivity=4)
    for i in range(1, n):
        if stats[i, 4] < 80 * FINE * FINE:
            paper[label == i] = 1
    paper = np.maximum(cv2.GaussianBlur(paper, (0, 0), 0.8), alpha)

    rgb = big[..., :3] + CREAM * (1 - alpha[..., None])
    out = cv2.resize(np.dstack([rgb * paper[..., None], paper]), (W, H), interpolation=cv2.INTER_AREA)
    out[..., :3] /= np.maximum(out[..., 3:], 1e-3)
    out[..., 3] *= 255
    return out.clip(0, 255).round().astype(np.uint8)


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT
    out.mkdir(parents=True, exist_ok=True)
    poses = read_poses()
    for i, pose in enumerate(ORDER):
        for blinking in (False, True):
            img = picture(poses[pose - 1], DIP.get(pose, 0), blinking)
            name = f'tabby-walk-{i + 1:02d}{"-blink" if blinking else ""}.webp'
            cv2.imwrite(str(out / name), cv2.cvtColor(img, cv2.COLOR_RGBA2BGRA), [cv2.IMWRITE_WEBP_QUALITY, 93])


if __name__ == '__main__':
    main()
