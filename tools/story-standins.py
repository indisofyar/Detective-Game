"""Draws the stand-in pictures for the full story: rough shapes, in the right place and at the right size.

  python3 tools/story-standins.py            only the ones that don't exist yet
  python3 tools/story-standins.py --force    all of them, over any real art

Each is replaced by a painting of the same name (see ART.md). Needs Pillow.
"""
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent / 'public' / 'art'
FORCE = '--force' in sys.argv
INK, SLATE, PLUM, MUSTARD, TERRA, PINK, CREAM = '#312a42', '#6f7c9e', '#4b3f63', '#eab445', '#d96342', '#eb8aa8', '#fbf5e8'
PAPER, WOOD, DARKWOOD, GREEN, MINT, GREY, GOLD = '#f4eddb', '#b98652', '#6b4630', '#7fa35b', '#a9d3c4', '#a7a6ad', '#d8a63c'
SLOPE = 165 / 493


def font(size, bold=True):
    for name in ('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf', 'LiberationSans-Bold.ttf', 'Arial Bold.ttf', 'Arial.ttf'):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default(size)


class Pic:
    """A picture drawn at twice its size, then scaled down."""

    def __init__(self, w, h, bg=None):
        self.w, self.h = w, h
        self.im = Image.new('RGBA', (w * 2, h * 2), bg or (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def p(self, pts, fill, line=INK, width=4):
        pts = [(x * 2, y * 2) for x, y in pts]
        self.d.polygon(pts, fill=fill)
        if line:
            self.d.line(pts + pts[:2], fill=line, width=width * 2, joint='curve')

    def r(self, x0, y0, x1, y1, fill, line=INK, width=4, round_=8):
        self.d.rounded_rectangle([x0 * 2, y0 * 2, x1 * 2, y1 * 2], round_ * 2, fill=fill, outline=line, width=width * 2 if line else 0)

    def o(self, x, y, rx, ry, fill, line=INK, width=4):
        self.d.ellipse([(x - rx) * 2, (y - ry) * 2, (x + rx) * 2, (y + ry) * 2], fill=fill, outline=line, width=width * 2 if line else 0)

    def l(self, pts, fill=INK, width=4):
        self.d.line([(x * 2, y * 2) for x, y in pts], fill=fill, width=int(width * 2), joint='curve')

    def t(self, x, y, text, size, fill=INK, anchor='mm', bold=True):
        self.d.multiline_text((x * 2, y * 2), text, font=font(size * 2, bold), fill=fill, anchor=anchor, align='center')

    def paste(self, file, x, y, w, rot=0, bright=1.0):
        """An existing picture, its middle at (x, y)."""
        a = Image.open(ROOT / file).convert('RGBA')
        a = a.resize((int(w * 2), int(w * 2 * a.height / a.width)), Image.LANCZOS)
        if bright != 1:
            alpha = a.getchannel('A')
            a = ImageEnhance.Brightness(a.convert('RGB')).enhance(bright).convert('RGBA')
            a.putalpha(alpha)
        if rot:
            a = a.rotate(rot, Image.BICUBIC, expand=True)
        self.im.alpha_composite(a, (max(0, int(x * 2 - a.width / 2)), max(0, int(y * 2 - a.height / 2))))

    def box(self, x, y, w, c, h, top, left, right):
        """A box on the floor whose front corner is at (x, y), `w` across, `c` of it left of the corner. Returns its top's middle."""
        a, b = c * w, (1 - c) * w
        F, L, R = (x, y), (x - a, y - a * SLOPE), (x + b, y - b * SLOPE)
        B = (x - a + b, y - w * SLOPE)
        up = lambda q: (q[0], q[1] - h)
        self.p([F, L, up(L), up(F)], left)
        self.p([F, R, up(R), up(F)], right)
        self.p([up(F), up(L), up(B), up(R)], top)
        return ((L[0] + R[0]) / 2, (up(F)[1] + up(B)[1]) / 2)

    def save(self, name):
        dest = ROOT / name
        if dest.exists() and not FORCE:
            return
        dest.parent.mkdir(parents=True, exist_ok=True)
        im = self.im.resize((self.w, self.h), Image.LANCZOS)
        if dest.suffix == '.png':
            im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())  # edge to edge, as fit-art.py makes them
        if dest.suffix == '.jpg':
            im.convert('RGB').save(dest, quality=88)
        else:
            im.save(dest)
        print(name, f'{im.width} x {im.height}')


# ---------------------------------------------------------------- rooms, 1920 x 1080 (1.5 px for each stage px)

class Room(Pic):
    def __init__(self, left, right, floor):
        super().__init__(1920, 1080, PAPER)
        k = self.k
        self.p([k(147, 490), k(640, 325), k(640, 75), k(147, 240)], left)
        self.p([k(640, 325), k(1133, 490), k(1133, 240), k(640, 75)], right)
        self.p([k(640, 325), k(1133, 490), k(640, 655), k(147, 490)], floor)

    @staticmethod
    def k(x, y):
        return (x * 1.5, y * 1.5)

    @staticmethod
    def base(x):
        return 325 + abs(x - 640) * SLOPE

    def on(self, x, z):
        """The point on the wall at stage x, z px up from the floor."""
        return self.k(x, self.base(x) - z)

    def wall(self, x0, x1, z0, z1, fill, line=INK, width=4):
        self.p([self.on(x0, z0), self.on(x1, z0), self.on(x1, z1), self.on(x0, z1)], fill, line, width)

    def shelves(self, x0, x1, z1, rows, seed):
        rnd = random.Random(seed)
        self.wall(x0, x1, 0, z1, DARKWOOD)
        step = z1 / rows
        for r in range(rows):
            x = x0 + 6
            while x < x1 - 12:
                w = rnd.choice([6, 8, 10])
                self.wall(x, x + w, r * step + 5, r * step + step * rnd.uniform(.6, .85), rnd.choice([TERRA, MUSTARD, SLATE, PINK, CREAM, GREEN, PLUM]), INK, 1)
                x += w + 1
            self.wall(x0, x1, r * step, r * step + 4, WOOD, INK, 1)


def owlgilvy():
    r = Room('#b9b48f', '#c9c3a0', '#8b8f86')
    for i in range(1, 8):
        a, b = 147 + 493 * i / 8, 640 + 493 * i / 8
        r.l([r.k(a, r.base(a)), r.k(a + 493, r.base(a) + 165)], '#7d8179', 2)
        r.l([r.k(b, r.base(b)), r.k(b - 493, r.base(b) + 165)], '#7d8179', 2)
    r.wall(178, 300, 110, 215, '#f0a86b')                      # window at dusk
    r.l([r.on(239, 110), r.on(239, 215)])
    r.wall(185, 250, 0, 80, GREY)                              # filing cabinet and a droopy plant
    r.l([r.on(185, 40), r.on(250, 40)])
    r.o(*r.on(217, 108), 45, 30, GREEN)
    r.wall(325, 435, 95, 190, WOOD)                            # corkboard with the bus timetable
    r.wall(345, 400, 105, 180, CREAM)
    r.t(*r.on(373, 160), '42', 34, TERRA)
    r.t(*r.on(373, 130), 'SUFFOLK ST', 13)
    r.shelves(465, 610, 200, 4, 3)                             # bookshelf
    r.wall(662, 738, 90, 190, CREAM)                           # calendar
    r.wall(662, 738, 165, 190, TERRA)
    r.t(*r.on(700, 177), 'OCTOBER', 16, CREAM)
    r.o(*r.on(705, 125), 24, 22, None, '#cc2b2b', 5)
    r.t(*r.on(705, 125), '17', 24)
    r.o(*r.on(780, 200), 36, 36, CREAM)                        # clock, 5:58
    cx, cy = r.on(780, 200)
    r.l([(cx, cy), (cx - 2, cy + 18)], INK, 5)
    r.l([(cx, cy), (cx - 5, cy - 27)], INK, 3)
    r.wall(800, 930, 0, 85, WOOD)                              # kitchenette: newspaper, water cooler
    r.wall(800, 930, 80, 90, CREAM)
    r.p([r.on(812, 88), r.on(862, 88), r.on(872, 108), r.on(822, 108)], CREAM)
    r.t(*r.on(842, 98), 'NEWS', 15)
    r.wall(888, 922, 88, 125, SLATE)
    r.wall(892, 918, 125, 170, '#a9d8ea')
    r.wall(955, 1030, 0, 180, DARKWOOD)                        # Terrence's corner office
    r.wall(965, 1020, 90, 165, '#f3d58a')
    r.t(*r.on(992, 74), 'T. OWLGILVY', 11, MUSTARD)
    r.wall(1050, 1112, 0, 175, '#2f3350')                      # the way out
    r.t(*r.on(1081, 192), 'EXIT', 20, TERRA)
    r.save('backgrounds/owlgilvy.jpg')


def library():
    r = Room('#7d5c4a', '#8a6650', '#a87b55')
    for i in range(1, 12):
        b = 640 + 493 * i / 12
        r.l([r.k(b, r.base(b)), r.k(b - 493, r.base(b) + 165)], '#93693f', 2)
    r.p([r.k(640, 415), r.k(880, 495), r.k(640, 575), r.k(400, 495)], '#7a3f52')  # rug
    r.p([r.k(640, 428), r.k(840, 495), r.k(640, 562), r.k(440, 495)], '#94506a', None)
    r.wall(175, 285, 0, 190, '#2f3350')                        # the way in from the mall
    r.shelves(310, 625, 225, 5, 5)
    r.shelves(655, 890, 225, 5, 8)
    r.wall(925, 1040, 0, 200, DARKWOOD)                        # the meeting room
    r.wall(945, 1020, 85, 180, '#f3d58a')
    r.t(*r.on(982, 214), 'MEETING ROOM', 15, CREAM)
    r.save('backgrounds/library.jpg')


# ---------------------------------------------------------------- things that fill the screen, 1600 x 900

def closeups():
    p = Pic(1600, 900, '#c9c3a0')
    p.r(430, 60, 1170, 860, CREAM)
    p.r(430, 60, 1170, 200, TERRA)
    p.t(800, 130, 'OCTOBER', 70, CREAM)
    for d in range(1, 32):
        x, y = 490 + ((d + 2) % 7) * 103, 260 + ((d + 2) // 7) * 118
        p.t(x, y, str(d), 34)
    x, y = 490 + (19 % 7) * 103, 260 + (19 // 7) * 118
    for i in range(3):
        p.o(x + i * 3, y + i * 2, 52 + i * 5, 44 + i * 5, None, '#cc2b2b', 4)
    p.t(x - 95, y + 78, 'Dinner w/ Bea!!', 34, '#cc2b2b')
    p.save('closeups/calendar.jpg')

    p = Pic(1600, 900, WOOD)
    p.r(300, 40, 1300, 870, CREAM)
    p.t(800, 100, 'THE BRISBANE BUGLE', 44)
    p.l([(340, 145), (1260, 145)])
    p.t(800, 225, 'MOANING LIZARD UNVEILED\nAT STARLIGHT MALL', 50)
    p.r(520, 310, 1080, 760, GOLD, width=8)
    p.r(560, 350, 1040, 720, '#5b6b58')
    lizard(p, 800, 560, 1.0)
    for i in range(8):
        for x in (340, 1110):
            p.l([(x, 340 + i * 55), (x + 150, 340 + i * 55)], GREY, 5)
    p.save('closeups/newspaper.jpg')

    p = Pic(1600, 900, '#2b2539')
    p.r(120, 90, 330, 110, WOOD)
    p.p([(300, 130), (560, 130), (640, 420), (560, 800), (300, 800), (220, 420)], GREEN)   # the costume
    p.p([(520, 640), (760, 800), (540, 800)], GREEN)
    p.o(430, 210, 130, 80, GREEN)
    p.o(380, 170, 26, 26, CREAM)
    p.o(480, 170, 26, 26, CREAM)
    p.l([(430, 300), (430, 760)], GREY, 10)
    for i in range(4):
        p.o(445, 380 + i * 90, 34, 10, '#8a5a34')
    p.r(860, 560, 1480, 600, WOOD)
    p.r(900, 400, 990, 560, SLATE)
    p.o(945, 440, 22, 22, TERRA)
    p.t(945, 520, 'VACUUM', 17, CREAM)
    p.r(1060, 420, 1190, 560, '#8d62b5')
    p.t(1125, 490, 'DROW\nSAMBA', 26, CREAM)
    p.p([(1240, 330), (1460, 310), (1480, 560), (1260, 560)], CREAM)
    p.t(1360, 430, 'INSURANCE\nCLAIM\nMoaning Lizard\n16 October', 24)
    p.save('closeups/secret-room.jpg')

    p = Pic(1600, 900, '#6d4a66')
    p.p([(300, 520), (1300, 520), (1150, 780), (450, 780)], WOOD, width=8)
    p.p([(360, 545), (1240, 545), (1200, 610), (400, 610)], DARKWOOD)
    p.r(470, 520, 1130, 600, CREAM)
    p.o(470, 560, 26, 40, '#e4d7b6')
    p.o(1130, 560, 26, 40, '#5b6b58')
    p.p([(960, 200), (1330, 130), (1360, 180), (990, 260)], WOOD)
    p.l([(1150, 170), (1150, 40)], DARKWOOD, 12)
    p.t(800, 700, 'SANTA MARIA', 50, MUSTARD)
    p.save('closeups/galleon-open.jpg')


def lizard(p, x, y, k):
    p.o(x, y, 110 * k, 90 * k, '#9fae6a')
    p.o(x - 40 * k, y - 45 * k, 26 * k, 26 * k, CREAM)
    p.o(x + 40 * k, y - 45 * k, 26 * k, 26 * k, CREAM)
    p.o(x - 40 * k, y - 38 * k, 9 * k, 9 * k, INK)
    p.o(x + 40 * k, y - 38 * k, 9 * k, 9 * k, INK)
    p.o(x, y + 35 * k, 24 * k, 32 * k, INK)


# ---------------------------------------------------------------- the main hall

def mall():
    def case(name, inside, glass, alpha):
        p = Pic(600, 700)
        p.r(6, 590, 594, 696, '#d9d2c4')
        p.r(40, 560, 560, 600, '#e8e2d6')
        p.r(60, 30, 540, 565, glass, INK, 5, 4)
        if inside:
            p.r(105, 110, 495, 520, GOLD, width=5)
            p.r(145, 150, 455, 480, inside)
            if inside == '#5b6b58':
                lizard(p, 300, 330, 1)
        if name == 'case-smashed':
            p.p([(60, 30), (330, 30), (270, 150), (380, 220), (250, 300), (330, 430), (180, 400), (60, 520)], (0, 0, 0, 0), INK, 3)
            p.r(105, 110, 495, 520, GOLD, width=5)
            p.r(145, 150, 455, 480, '#c9c3b8')
            for x, y in ((120, 610), (220, 640), (330, 615), (420, 650), (500, 620), (270, 670)):
                p.p([(x, y), (x + 34, y - 12), (x + 22, y + 20)], '#cfe6ee', INK, 2)
            p.p([(372, 222), (420, 190), (440, 200), (396, 240)], '#8a5a34', INK, 2)
        p.save(f'mall/{name}.png')
    case('case-dark', None, '#3b4160', 1)
    case('case-smashed', None, (190, 220, 235, 90), .4)
    case('case-restored', '#5b6b58', (190, 220, 235, 70), .4)

    p = Pic(640, 220)
    for x in (30, 610):
        p.r(x - 12, 30, x + 12, 205, GOLD)
        p.o(x, 24, 20, 20, GOLD)
        p.o(x, 206, 28, 12, GOLD)
    p.l([(30, 60), (130, 120), (240, 148), (320, 154), (400, 148), (510, 120), (610, 60)], '#a02b45', 18)
    p.save('mall/rope.png')

    p = Pic(1400, 200)
    pts = [(x, 20 + 110 * (1 - ((x - 700) / 700) ** 2)) for x in range(0, 1401, 50)]
    p.l(pts, INK, 3)
    for i in range(1, 28, 2):
        x, y = pts[i]
        p.p([(x - 30, y), (x + 30, y), (x, y + 62)], [TERRA, MUSTARD, PINK, MINT, SLATE][i // 2 % 5], INK, 3)
    p.save('mall/bunting.png')

    p = Pic(800, 260)
    for i in range(6):
        x, y = 70 + i * 130, 85 + (i % 2) * 90
        p.o(x, y, 42, 22, '#7a5a3c', None)
        for k in range(3):
            p.p([(x + 36, y - 16 + k * 14), (x + 66, y - 14 + k * 14), (x + 38, y - 6 + k * 14)], '#7a5a3c', None)
    p.save('mall/footprints.png')

    p = Pic(480, 380)
    p.r(110, 30, 370, 300, GREY)
    p.r(150, 60, 330, 120, SLATE)
    p.paste('b3/robo-vacuum.png', 240, 250, 380)
    for x, y in ((90, 262), (130, 290), (170, 304)):
        p.o(x, y, 22, 6, '#6fae3d', None)
    p.save('mall/vacuum-docked.png')


# ---------------------------------------------------------------- furniture and props

def props():
    p = Pic(720, 560)
    x, y = p.box(252, 552, 712, .345, 170, WOOD, '#8f6238', '#a87444')          # Tabby's desk
    p.r(80, 60, 110, 240, MUSTARD)                                               # lamp and lanyard
    p.p([(40, 100), (150, 100), (125, 30), (65, 30)], MUSTARD)
    p.l([(140, 100), (150, 170), (165, 190)], TERRA, 5)
    p.r(140, 185, 195, 255, CREAM)
    p.box(330, 300, 190, .5, 30, GREY, GREY, GREY)                               # in-tray and folder
    p.p([(330, 268), (245, 240), (330, 210), (415, 240)], MUSTARD)
    p.p([(330, 246), (300, 236), (330, 225), (360, 236)], PINK)
    for i in range(4):
        p.p([(560, 290 - i * 10), (450, 255 - i * 10), (545, 222 - i * 10), (655, 257 - i * 10)], CREAM, INK, 2)
    p.save('b3/owl-desk.png')

    p = Pic(220, 170)
    p.l([(30, 70), (10, 20), (110, 6), (205, 24), (190, 70)], TERRA, 7)
    p.r(24, 50, 196, 160, SLATE)
    p.r(80, 34, 140, 56, SLATE)
    p.o(110, 106, 40, 40, INK)
    p.o(110, 106, 24, 24, '#a9d8ea')
    p.o(50, 76, 14, 14, PINK)
    p.o(172, 140, 12, 12, MUSTARD)
    p.save('b3/owl-camera.png')

    p = Pic(200, 130)
    p.p([(100, 124), (6, 80), (96, 8), (194, 50)], INK)
    p.p([(100, 108), (28, 78), (96, 24), (172, 52)], '#a9d8ea')
    p.p([(98, 80), (66, 66), (96, 44), (128, 58)], CREAM, None)
    p.save('b3/phone-lying.png')

    p = Pic(260, 420)
    for x in (40, 215):
        p.r(x - 8, 180, x + 8, 412, WOOD)
    p.r(30, 20, 230, 60, WOOD)
    p.r(20, 230, 240, 262, WOOD)
    p.p([(40, 50), (220, 50), (245, 300), (15, 300)], '#4a5b46')
    p.p([(180, 60), (215, 60), (250, 280), (215, 300)], '#5a6d55')
    p.p([(222, 220), (256, 200), (240, 246)], '#8d62b5')
    p.o(110, 200, 50, 60, '#8b8b83', None)
    p.save('b3/chair-jacket.png')

    p = Pic(240, 220)
    for x, y, c in ((8, 20, CREAM), (90, 6, '#f6d9de'), (164, 26, CREAM), (40, 116, '#dfe9f2'), (130, 120, CREAM)):
        p.r(x, y, x + 68, y + 90, c, INK, 3, 2)
        for i in range(5):
            p.l([(x + 10, y + 18 + i * 13), (x + 54 - i % 2 * 12, y + 18 + i * 13)], GREY, 2)
    p.save('b3/wall-poems.png')

    p = Pic(260, 230)
    p.box(120, 224, 250, .46, 110, GREY, '#8f8e96', '#bcbbc2')
    p.r(80, 20, 130, 80, CREAM)
    p.l([(60, 150), (90, 165)], INK, 6)
    p.o(180, 150, 10, 10, INK)
    p.o(214, 138, 10, 10, INK)
    p.l([(182, 176), (200, 180), (220, 164)], INK, 5)
    p.save('b3/toaster.png')

    p = Pic(300, 280)
    p.box(140, 272, 290, .47, 90, SLATE, '#55617f', '#7f8cae')
    p.box(140, 180, 180, .47, 60, GREY, GREY, GREY)
    p.p([(205, 150), (292, 120), (292, 235), (205, 264)], CREAM)
    p.t(248, 170, 'REPAIR', 15, TERRA)
    for i in range(4):
        p.l([(215, 196 + i * 13), (280, 176 + i * 13)], GREY, 3)
    p.save('b3/till-ticket.png')

    p = Pic(420, 360)
    p.r(195, 150, 225, 340, GREY)
    p.o(210, 340, 80, 16, GREY)
    p.o(210, 130, 204, 76, CREAM)
    for x, c in ((130, '#3d3548'), (270, '#8fbf6a')):
        p.p([(x - 28, 40), (x + 28, 40), (x + 20, 128), (x - 20, 128)], '#e8eef0')
        p.p([(x - 23, 106), (x + 23, 106), (x + 20, 126), (x - 20, 126)], c, None)
        p.l([(x + 5, 60), (x + 20, 6)], TERRA, 5)
    p.save('b3/juce-table.png')

    p = Pic(260, 230)
    p.p([(60, 224), (200, 224), (180, 160), (80, 160)], WOOD)
    p.r(10, 10, 250, 186, CREAM)
    p.r(28, 26, 232, 170, '#ffe2a8')
    for i, c in enumerate(('#f2a03d', '#c5476f', '#7fb04f')):
        p.r(42 + i * 62, 48, 94 + i * 62, 148, c, INK, 3)
    p.save('b3/juce-ipad.png')

    p = Pic(240, 300)
    p.l([(50, 60), (20, 292)], WOOD, 9)
    p.l([(190, 60), (220, 292)], WOOD, 9)
    p.r(20, 10, 220, 230, WOOD)
    p.r(36, 26, 204, 214, '#33413c')
    p.t(120, 118, 'Juice of\nthe day:\nMANGO\nTANGO!', 26, CREAM)
    p.save('b3/juce-chalkboard.png')

    p = Pic(260, 260)
    p.r(6, 6, 254, 254, GOLD)
    p.r(24, 24, 236, 236, '#e7eef0')
    p.r(24, 200, 236, 236, DARKWOOD)
    p.p([(50, 160), (210, 160), (185, 198), (75, 198)], WOOD)
    p.l([(130, 160), (130, 50)], DARKWOOD, 6)
    p.p([(136, 60), (190, 140), (136, 140)], CREAM)
    p.p([(122, 70), (80, 140), (122, 140)], CREAM)
    p.save('b3/wall-boat-case.png')

    p = Pic(260, 520)
    q = [(16, 26), (236, 6), (250, 496), (30, 514)]
    p.p(q, '#efe4cc')
    p.p([(20, 250), (243, 232), (244, 250), (21, 268)], PINK, None)
    p.p([(21, 276), (244, 258), (245, 272), (22, 290)], MINT, None)
    p.l([q[0], q[3], q[2]], '#4b3f38', 9)
    p.save('b3/wall-crooked-panel.png')

    p = Pic(180, 230)
    p.r(8, 8, 172, 222, CREAM, INK, 4, 3)
    p.t(90, 32, 'ROTA', 26, TERRA)
    for i in range(5):
        p.l([(24, 62 + i * 18), (156, 62 + i * 18)], GREY, 3)
    p.r(60, 140, 156, 212, '#f7dc6b', INK, 3, 2)
    p.save('b3/wall-rota.png')

    p = Pic(900, 330)
    for i, (c, who) in enumerate(((TERRA, 'zoe-neutral'), (SLATE, 'freya-neutral'), (MUSTARD, 'marcus-neutral'), (GREEN, 'alex-neutral'))):
        x = 125 + i * 215
        p.paste(f'characters/{who}.png', x - 20, 130, 170, 25)
        p.o(x, 255, 118, 66, c)
        p.l([(x - 90, 250), (x + 90, 235)], CREAM, 8)
    p.save('b3/sleepers.png')


# ---------------------------------------------------------------- people

def people():
    p = Pic(520, 600)
    p.paste('characters/montegro-neutral.png', 260, 300, 520, 0, .82)
    p.p([(70, 600), (450, 600), (410, 440), (260, 500), (110, 440)], '#8b7a4f')
    p.p([(230, 470), (290, 470), (275, 600), (245, 600)], '#4f6b4a')
    p.save('characters/terrence-neutral.png')

    p = Pic(260, 400)
    for x in (100, 160):
        p.r(x - 20, 320, x + 20, 392, '#4a5a86')
    p.r(60, 190, 200, 340, '#ecdcc0', INK, 4, 50)
    p.paste('characters/bea-neutral.png', 130, 118, 236)
    p.save('characters/bea.png')

    p = Pic(420, 460)
    for x, c in ((115, '#9a8468'), (305, '#c9c3b8')):
        p.r(x - 62, 200, x + 62, 400, '#34456e', INK, 4, 40)
        p.r(x - 40, 380, x - 6, 452, INK)
        p.r(x + 6, 380, x + 40, 452, INK)
        p.o(x, 130, 74, 70, c)
        p.r(x - 62, 48, x + 62, 86, '#22305a')
        p.o(x - 26, 128, 7, 9, INK)
        p.o(x + 26, 128, 7, 9, INK)
        p.o(x + 28, 250, 12, 14, MUSTARD)
    p.save('characters/officers.png')

    p = Pic(530, 600)
    p.paste('b3/luxe-armchair.png', 265, 318, 530)
    p.paste('characters/gerald-sleepy.png', 262, 290, 270, 10)
    p.save('characters/gerald-asleep.png')

    for src, dest in (('montegro-surprised', 'montegro-angry'), ('marcus-suspicious', 'marcus-asleep')):
        copy(f'characters/{src}.png', f'characters/{dest}.png')
    copy('figures/marcus-neutral.webp', 'figures/marcus-asleep.webp')


def copy(src, dest):
    if (ROOT / dest).exists() and not FORCE:
        return
    (ROOT / dest).write_bytes((ROOT / src).read_bytes())
    print(dest, '(a copy, until it is painted)')


# ---------------------------------------------------------------- Tabby's photos, 900 x 750

def photo(name, bg, draw):
    p = Pic(900, 750, bg)
    draw(p)
    # The flash lights the middle and leaves the edges dark.
    small = Image.new('L', (90, 75), 150)
    ImageDraw.Draw(small).ellipse([6, 3, 84, 70], fill=0)
    mask = small.filter(ImageFilter.GaussianBlur(9)).resize(p.im.size)
    p.im = Image.composite(Image.new('RGBA', p.im.size, '#1f2340'), p.im, mask)
    p.save(f'photos/clue-{name}.jpg')


def phone(who):
    def draw(p):
        p.r(270, 60, 630, 700, INK, INK, 6, 46)
        p.r(294, 100, 606, 660, '#dfe9f2', INK, 3, 20)
        p.t(450, 150, who, 40)
        p.t(450, 215, '8:50 pm', 24, SLATE)
        p.r(320, 270, 560, 370, PINK, INK, 4, 30)
        p.t(440, 320, 'smoothie? x', 32)
    return draw


def photos():
    def prints(p):
        for i in range(4):
            x, y = 170 + i * 180, 520 - i * 90
            p.o(x, y, 62, 40, '#7a5a3c', None)
            for k in range(3):
                p.p([(x + 48, y - 40 + k * 24), (x + 96, y - 50 + k * 24), (x + 56, y - 18 + k * 24)], '#7a5a3c', None)
    photo('footprints', '#e6dccb', prints)

    def feather(p):
        p.p([(80, 750), (200, 330), (330, 420), (430, 210), (560, 470), (700, 300), (830, 750)], '#cfe6ee')
        p.p([(400, 300), (640, 90), (700, 110), (680, 170), (450, 350)], '#8a5a34')
        p.l([(400, 330), (690, 105)], CREAM, 5)
    photo('feather', '#8d93ab', feather)

    def vacuum(p):
        p.paste('b3/robo-vacuum.png', 450, 390, 700)
        for x, y in ((190, 450), (260, 520), (350, 560)):
            p.o(x, y, 60, 14, '#6fae3d', None)
    photo('robo-vacuum', '#d9d2c4', vacuum)
    photo('zoe-phone', '#4b3f63', phone('Alvin'))
    photo('alvin-phone', '#c98a5a', phone('Zoe'))

    def computer(p):
        p.r(90, 60, 810, 640, '#d9d2b8', INK, 6, 30)
        p.r(140, 110, 760, 560, '#dfeee2')
        p.r(160, 130, 740, 170, SLATE)
        p.t(450, 150, 'reference', 24, CREAM)
        p.r(180, 200, 430, 470, '#c9b98a')
        p.r(230, 240, 380, 430, GOLD)
        p.r(460, 200, 720, 470, CREAM)
        for x, y in ((500, 250), (600, 230), (680, 300), (540, 380), (660, 430)):
            p.o(x, y, 13, 13, TERRA)
        p.t(450, 520, 'Last opened 9:05 pm', 26)
    photo('alvin-computer', '#a8683f', computer)

    def jacket(p):
        p.p([(0, 160), (900, 40), (900, 750), (0, 750)], '#4a5b46')
        p.o(260, 420, 170, 130, '#8b8b83', None)
        p.p([(470, 400), (610, 260), (760, 250), (740, 390), (600, 500)], '#8d62b5')
        p.l([(480, 400), (750, 260)], CREAM, 5)
    photo('alvin-jacket', '#c98a5a', jacket)

    def still(p):
        p.paste('mall/case-smashed.png', 610, 400, 400, 0, .55)
        p.o(330, 400, 130, 210, '#4f7a45')
        p.p([(400, 520), (640, 660), (330, 620)], '#4f7a45')
        p.o(300, 190, 100, 74, '#4f7a45')
        p.p([(330, 600), (470, 640), (430, 710), (300, 680)], '#9a5a76')
        for y in range(0, 750, 12):
            p.l([(0, y), (900, y)], '#2c3a4a', 1)
        p.t(170, 60, 'CAM 3  9:02 PM', 28, CREAM)
    photo('security-still', '#3f5266', still)

    def toaster(p):
        p.r(520, 110, 850, 330, INK)
        p.r(540, 130, 830, 300, '#a9d8ea')
        p.t(685, 215, 'Connected:\nBRUSH-PC', 26)
        p.paste('b3/toaster.png', 340, 460, 480)
        p.t(770, 700, '9:05 PM', 30, MUSTARD)
    photo('toaster', '#5a8f86', toaster)

    def closet(p):
        p.r(0, 0, 900, 460, '#aebf97', None)
        p.o(470, 250, 150, 190, '#8d8c78', None)
        for x in (330, 420):
            p.l([(x, 740), (x + 90, 470)], '#6f6b5e', 9)
        p.paste('b3/mop-bucket.png', 760, 420, 210)
    photo('supply-closet', '#97948a', closet)

    def boarding(p):
        p.p([(110, 230), (780, 150), (830, 470), (160, 560)], CREAM)
        p.p([(110, 230), (780, 150), (790, 215), (120, 296)], TERRA)
        p.t(450, 225, 'BOARDING PASS', 38, CREAM)
        p.t(460, 380, '11:00 AM   18 OCT', 46)
    photo('boarding-pass', '#6f7c9e', boarding)


owlgilvy()
library()
closeups()
mall()
props()
people()
photos()
