"""Concept drafts for the six Act 2 bosses (nextSteps.md C3.1). No image dependencies.

Writes assets/bosses/drafts-act2/: one sheet per boss (its key states, 4x blocks) and
act2-bosses-overview.png. These are storyboard drafts for approval, not game sprites;
the shipped sprites will be painted by tools/make-bosses.py once the designs are approved.

The look copies tools/boss_facets.py: chunky blocks, flat facets in five shades lit from
the upper left, a dark ink outline, an amber rim where the light catches an edge, a few
speckle blocks, and stepped flat glows.
"""
from pathlib import Path
import math
import random
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/bosses/drafts-act2'
INK = (14, 8, 28)
RIM = (240, 168, 72)
SKY = (11, 18, 34)
TEXT = (220, 214, 240)
DIM = (130, 124, 160)
L3 = (-.42, -.61, .68)


def hexc(v):
    v = v.lstrip('#')
    return tuple(int(v[i:i + 2], 16) for i in (0, 2, 4))


def pal(*h):
    return [hexc(x) for x in h]


# Palettes shared with tools/boss_facets.py, plus a few new ones for Act 2.
STEEL = pal('#14102c', '#2a2460', '#4a4a9c', '#8a8ad8', '#dcdcff')
VIOLET = pal('#10082a', '#2a1660', '#5a36a8', '#9a70e0', '#d8c0ff')
ICE = pal('#10164a', '#2a3c9c', '#5a8ae0', '#a4d4ff', '#f0fcff')
FIRE = pal('#4a0a08', '#b01c10', '#f0541c', '#ffa830', '#fff0b0')
CHAR = pal('#0a0610', '#201418', '#443034', '#7a564c', '#b88a70')
GUN = pal('#0c0e1c', '#1c2440', '#34447a', '#5e74b0', '#a4bce8')
MAG = pal('#2a0828', '#6a1060', '#b4249c', '#f060cc', '#ffc8f4')
VOID = pal('#04020a', '#0c0618', '#1c1038', '#341e68', '#5a3aa8')
REDSTAR = pal('#2a0610', '#6a1018', '#b42a1c', '#f0682c', '#ffc890')
WHITE = pal('#1c1c34', '#4a4a74', '#9a9ac8', '#dcdcf8', '#ffffff')
WOOD = pal('#1e0e08', '#4a2414', '#8a4a24', '#c88048', '#f0c088')
BRASS = pal('#2a1a08', '#6a4410', '#b07a1c', '#e8b440', '#fff0a0')
GLASS = pal('#0c1a2a', '#16303f', '#2c5466', '#7ab4c4', '#d0f4ff')
HULL = pal('#111b27', '#2c3c48', '#536976', '#9cafb6', '#dae4e1')
PORCELAIN = pal('#1c1828', '#484264', '#8e88b0', '#dcd8f2', '#ffffff')
LAPIS = pal('#08102c', '#122868', '#2250b0', '#4c8ae4', '#a8dcff')
GOLD = pal('#2a1604', '#6e440c', '#be8218', '#f4c03e', '#fff4ad')


def lit(nx, ny, bias=0.0):
    n = math.hypot(nx, ny) or 1
    v = (nx * -.55 + ny * -.8) / n
    return max(0, min(4, int(2 + 2.2 * v + bias + .5)))


def inside(x, y, poly):
    r = False
    a = poly[-1]
    for b in poly:
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]:
            r = not r
        a = b
    return r


class Canvas:
    """Logical pixels; every outlined shape belongs to a group (no seams inside a group)."""

    def __init__(self, w, h, seed=1, rim=RIM):
        self.w, self.h, self.rim = w, h, rim
        self.c = [None] * (w * h)
        self.g = [0] * (w * h)
        self.ngroups = 0
        self.rnd = random.Random(seed)
        self.top = []

    def group(self):
        self.ngroups += 1
        return self.ngroups

    # ---------------------------------------------------------------- shapes
    def _fill(self, test, colour, box, grp):
        grp = grp or self.group()
        x0, y0, x1, y1 = (max(0, int(box[0]) - 1), max(0, int(box[1]) - 1),
                          min(self.w, int(box[2]) + 2), min(self.h, int(box[3]) + 2))
        for y in range(y0, y1):
            for x in range(x0, x1):
                if test(x + .5, y + .5):
                    self.c[y * self.w + x] = colour(x + .5, y + .5) + (255,)
                    self.g[y * self.w + x] = grp
        return grp

    def _speck(self, palette, shade, speck):
        def f(x, y):
            s = shade
            r = self.rnd.random()
            if r < speck:
                s = max(0, s - 1)
            elif s <= 1 and r > 1 - speck * .5:
                s = 3
            return palette[s]
        return f

    def poly(self, pts, palette, shade, grp=None, speck=.07):
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        return self._fill(lambda x, y: inside(x, y, pts), self._speck(palette, shade, speck),
                          (min(xs), min(ys), max(xs), max(ys)), grp)

    def plate(self, pts, palette, bias=0.0, grp=None, speck=.07):
        """A flat facet shaded by the direction from the shape's centre of mass outward."""
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        return self.poly(pts, palette, lit(cx - self.cx, cy - self.cy, bias), grp, speck)

    def ball(self, cx, cy, rx, ry=None, palette=STEEL, sectors=8, bias=0.0, rot=0.3, grp=None, speck=.06):
        ry = rx if ry is None else ry
        step = math.tau / sectors

        def colour(x, y):
            nx, ny = (x - cx) / rx, (y - cy) / ry
            d = math.hypot(nx, ny)
            a = (math.floor((math.atan2(ny, nx) - rot) / step) + .5) * step + rot
            rr = .25 if d < .5 else .72 if d < .85 else .94
            n = (math.cos(a) * rr, math.sin(a) * rr, math.sqrt(1 - rr * rr))
            v = n[0] * L3[0] + n[1] * L3[1] + n[2] * L3[2]
            s = max(0, min(4, int((v + 1) / 2 * 5 - .6 + bias + .5)))
            return self._speck(palette, s, speck)(x, y)
        return self._fill(lambda x, y: ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, colour,
                          (cx - rx, cy - ry, cx + rx, cy + ry), grp)

    def gem(self, cx, cy, r, palette, n=6, rot=0.0, bias=0.0, grp=None):
        grp = grp or self.group()
        pts = [(cx + math.cos(rot + i * math.tau / n) * r, cy + math.sin(rot + i * math.tau / n) * r) for i in range(n)]
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            mid = ((a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy)
            self.poly([(cx, cy), a, b], palette, lit(*mid, bias=bias + .4), grp, .03)
        return grp

    def limb(self, a, b, w0, w1, palette, shade=None, grp=None, speck=.06):
        dx, dy = b[0] - a[0], b[1] - a[1]
        n = math.hypot(dx, dy) or 1
        px, py = -dy / n, dx / n
        pts = [(a[0] + px * w0, a[1] + py * w0), (b[0] + px * w1, b[1] + py * w1),
               (b[0] - px * w1, b[1] - py * w1), (a[0] - px * w0, a[1] - py * w0)]
        if shade is None:
            shade = lit(-px if px * -.55 + py * -.8 < 0 else px, -py if px * -.55 + py * -.8 < 0 else py, -.4)
        return self.poly(pts, palette, shade, grp, speck)

    # ---------------------------------------------------------------- effects (no outline)
    def blend(self, x, y, rgb, a):
        x, y = int(x), int(y)
        if not (0 <= x < self.w and 0 <= y < self.h):
            return
        i = y * self.w + x
        old = self.c[i]
        if old is None:
            self.c[i] = tuple(rgb) + (int(255 * a),)
        else:
            oa = old[3] / 255
            na = a + oa * (1 - a)
            mix = tuple(int((rgb[k] * a + old[k] * oa * (1 - a)) / na) for k in range(3))
            self.c[i] = mix + (int(255 * na),)

    def glow(self, cx, cy, r, rgb, top=False, core=(255, 248, 220)):
        def run():
            steps = [(1.0, .16), (.74, .3), (.5, .55), (.28, .95)]
            for k, (f, a) in enumerate(steps):
                col = core if k == 3 else rgb
                rr = r * f
                for y in range(int(cy - rr) - 1, int(cy + rr) + 2):
                    for x in range(int(cx - rr) - 1, int(cx + rr) + 2):
                        if math.hypot(x + .5 - cx, y + .5 - cy) <= rr:
                            self.blend(x, y, col, a)
        self.top.append(run) if top else run()

    def line(self, a, b, rgb, alpha=1.0, width=1, dash=None, top=True, halo=None):
        def run():
            n = int(max(abs(b[0] - a[0]), abs(b[1] - a[1]))) + 1
            for i in range(n + 1):
                if dash and (i // dash[0]) % 2:
                    continue
                t = i / n
                x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
                if halo:
                    for ox, oy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                        self.blend(x + ox, y + oy, halo, .35)
                for o in range(width):
                    self.blend(x + (o if abs(b[1] - a[1]) > abs(b[0] - a[0]) else 0),
                               y + (0 if abs(b[1] - a[1]) > abs(b[0] - a[0]) else o), rgb, alpha)
        self.top.append(run) if top else run()

    def dot(self, x, y, rgb, a=1.0, top=True):
        self.top.append(lambda: self.blend(x, y, rgb, a)) if top else self.blend(x, y, rgb, a)

    def ring(self, cx, cy, rx, ry, rgb, alpha=1.0, part=None, top=True, dash=None):
        def run():
            n = int((rx + ry) * 4)
            for i in range(n):
                if dash and (i // dash) % 2:
                    continue
                a = i / n * math.tau
                if part == 'back' and math.sin(a) > 0:
                    continue
                if part == 'front' and math.sin(a) <= 0:
                    continue
                self.blend(cx + math.cos(a) * rx, cy + math.sin(a) * ry, rgb, alpha)
        self.top.append(run) if top else run()

    # ---------------------------------------------------------------- finish
    def finish(self):
        w, h = self.w, self.h
        c, g = self.c[:], self.g
        rim, ink = set(), set()
        for y in range(h):
            for x in range(w):
                i = y * w + x
                if g[i]:
                    for dx, dy in [(0, -1), (-1, 0), (0, 1), (1, 0)]:
                        X, Y = x + dx, y + dy
                        j = Y * w + X if 0 <= X < w and 0 <= Y < h else -1
                        ng = g[j] if j >= 0 else 0
                        if ng == 0 and (dx, dy) in [(0, -1), (-1, 0)]:
                            rim.add(i)
                        elif ng and ng != g[i] and ng < g[i]:
                            ink.add(i)
                elif any(0 <= x + dx < w and 0 <= y + dy < h and g[(y + dy) * w + x + dx]
                         for dx, dy in [(0, -1), (-1, 0), (0, 1), (1, 0)]):
                    ink.add(i)
        for i in rim:
            c[i] = self.rim + (255,)
        for i in ink:
            c[i] = INK + (255,)
        self.c = c
        for run in self.top:
            run()
        return self


# ------------------------------------------------------------------------- output
def png(path, w, h, px):
    def chunk(k, d):
        return struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k + d) & 0xffffffff)
    raw = b''.join(b'\0' + bytes(v for p in px[y * w:(y + 1) * w] for v in p) for y in range(h))
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
                     + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


ROWS = {
    'A': '.#./#.#/###/#.#/#.#', 'B': '##./#.#/##./#.#/##.', 'C': '.##/#../#../#../.##', 'D': '##./#.#/#.#/#.#/##.',
    'E': '###/#../##./#../###', 'F': '###/#../##./#../#..', 'G': '.##/#../#.#/#.#/.##', 'H': '#.#/#.#/###/#.#/#.#',
    'I': '###/.#./.#./.#./###', 'J': '..#/..#/..#/#.#/.#.', 'K': '#.#/#.#/##./#.#/#.#', 'L': '#../#../#../#../###',
    'M': '#.#/###/###/#.#/#.#', 'N': '##./#.#/#.#/#.#/#.#', 'O': '.#./#.#/#.#/#.#/.#.', 'P': '##./#.#/##./#../#..',
    'Q': '.#./#.#/#.#/##./.##', 'R': '##./#.#/##./#.#/#.#', 'S': '.##/#../.#./..#/##.', 'T': '###/.#./.#./.#./.#.',
    'U': '#.#/#.#/#.#/#.#/###', 'V': '#.#/#.#/#.#/#.#/.#.', 'W': '#.#/#.#/###/###/#.#', 'X': '#.#/#.#/.#./#.#/#.#',
    'Y': '#.#/#.#/.#./.#./.#.', 'Z': '###/..#/.#./#../###', '0': '###/#.#/#.#/#.#/###', '1': '.#./##./.#./.#./###',
    '2': '##./..#/.#./#../###', '3': '##./..#/.#./..#/##.', '4': '#.#/#.#/###/..#/..#', '5': '###/#../##./..#/##.',
    '6': '.##/#../###/#.#/###', '7': '###/..#/.#./.#./.#.', '8': '###/#.#/###/#.#/###', '9': '###/#.#/###/..#/##.',
    '-': '.../.../###/.../...', '.': '.../.../.../.../.#.', ':': '.../.#./.../.#./...', '/': '..#/..#/.#./#../#..',
    '+': '.../.#./###/.#./...', ',': '.../.../.../.#./#..', ' ': '.../.../.../.../...', '(': '.#./#../#../#../.#.',
    ')': '.#./..#/..#/..#/.#.', "'": '.#./.#./.../.../...',
}
FONT = {k: v.replace('/', '') for k, v in ROWS.items()}


class Sheet:
    def __init__(self, w, h, bg=SKY):
        self.w, self.h = w, h
        self.p = [bg + (255,)] * (w * h)

    def blit(self, cv, ox, oy, q):
        for y in range(cv.h):
            for x in range(cv.w):
                col = cv.c[y * cv.w + x]
                if not col:
                    continue
                a = col[3] / 255
                for j in range(q):
                    for i in range(q):
                        X, Y = ox + x * q + i, oy + y * q + j
                        if 0 <= X < self.w and 0 <= Y < self.h:
                            b = self.p[Y * self.w + X]
                            self.p[Y * self.w + X] = tuple(int(col[k] * a + b[k] * (1 - a)) for k in range(3)) + (255,)

    def text(self, s, x, y, scale=2, col=TEXT):
        for ch in s.upper():
            glyph = FONT.get(ch, FONT[' '])
            for r in range(5):
                for c in range(3):
                    if glyph[r * 3 + c] == '#':
                        for j in range(scale):
                            for i in range(scale):
                                X, Y = x + c * scale + i, y + r * scale + j
                                if 0 <= X < self.w and 0 <= Y < self.h:
                                    self.p[Y * self.w + X] = col + (255,)
            x += 4 * scale


# ============================================================================ bosses
# 1. Syzygy -------------------------------------------------------------------------
def red_giant(c, x, y, r):
    c.glow(x, y, r * 1.45, (240, 90, 40))
    c.ball(x, y, r, palette=REDSTAR, sectors=10)
    for a in (2.2, 3.4, 5.1):
        c.dot(x + math.cos(a) * r * .55, y + math.sin(a) * r * .55, REDSTAR[0], .9)


def blue_dwarf(c, x, y, r):
    c.glow(x, y, r * 1.6, (110, 170, 255))
    c.gem(x, y, r, ICE, 6, .3)


def white_remnant(c, x, y, r):
    c.glow(x, y, r * 2.2, (220, 220, 255))
    c.ring(x, y, r * 2.2, r * .8, (200, 200, 240), .9, 'back', top=False)
    c.ball(x, y, r, palette=WHITE, sectors=6, bias=.6)
    c.ring(x, y, r * 2.2, r * .8, (240, 240, 255), 1, 'front')


def syzygy():
    a = Canvas(84, 64, 11)
    for i in range(0, 200, 3):
        t = i / 200 * math.tau
        a.blend(42 + 30 * math.sin(t), 32 + 16 * math.sin(2 * t), (120, 100, 190), .5)
    red_giant(a, 28, 36, 13)
    blue_dwarf(a, 62, 16, 7)
    white_remnant(a, 64, 48, 4)
    a.finish()

    b = Canvas(84, 64, 12)
    b.line((0, 58), (84, 8), (239, 185, 99), .95, 1, dash=(3, 2), top=False)
    red_giant(b, 18, 52, 9)
    blue_dwarf(b, 44, 36, 6)
    white_remnant(b, 68, 22, 4)
    b.glow(44, 36, 22, (255, 200, 120), top=True)
    b.finish()

    c = Canvas(96, 40, 13)
    # Nova: swollen red star, ring of sunspot countdown
    red_giant(c, 16, 20, 12)
    for i in range(10):
        ang = i / 10 * math.tau
        c.dot(16 + math.cos(ang) * 17, 20 + math.sin(ang) * 17, (255, 120, 60) if i < 6 else (90, 30, 30), 1)
    # Shatter: five crystal shards round an empty centre
    for i in range(5):
        ang = i / 5 * math.tau - .4
        c.glow(48 + math.cos(ang) * 10, 20 + math.sin(ang) * 10, 5, (110, 170, 255))
        c.gem(48 + math.cos(ang) * 10, 20 + math.sin(ang) * 10, 3.5 if i else 4.5, ICE, 4, ang)
    # Well: black core, bright accretion ring
    c.glow(80, 20, 14, (180, 140, 255))
    c.ring(80, 20, 14, 5, (255, 230, 200), 1, 'back', top=False)
    c.ball(80, 20, 6, palette=VOID, sectors=6, bias=-1)
    c.ring(80, 20, 14, 5, (255, 240, 220), 1, 'front')
    c.ring(80, 20, 11, 4, (200, 150, 255), .8, 'front')
    c.finish()
    return 'Syzygy', 'three bodies', [(a, 'three bodies dance'), (b, 'syzygy: flare along the line'),
                                      (c, 'last body: nova / shatter / well')]


# 2. Puppeteer ----------------------------------------------------------------------
# Mood: a broken stage animatronic in a spotlight. Cracked porcelain face, a fixed hinged
# grin, empty sockets with one pinprick of light, a torn coat over a bare metal frame and
# claws for hands. An original design: no character from any game is copied.
PORCELAIN = pal('#1a1626', '#4a4458', '#9a94a8', '#d8d2dc', '#fbf8f4')
STRING = (230, 220, 255)
STEELHI = (164, 188, 232)


def spotlight(c, x, w, rgb=(255, 240, 200), a=.07):
    for y in range(c.h):
        half = 3 + (w - 3) * y / c.h
        for X in range(int(x - half), int(x + half) + 1):
            c.blend(X, y, rgb, a)


def glove(c, x, y, s=1.0, flip=False, reach=False):
    """A long-fingered white glove gripping from above; the black sleeve runs off the top."""
    g = c.group()
    f = -1 if flip else 1
    c.poly([(x - 4 * s, 0), (x + 4 * s, 0), (x + 4.5 * s, y - 4 * s), (x - 4.5 * s, y - 4 * s)], VOID, 2, g)
    c.poly([(x - 5 * s, y - 5 * s), (x + 5 * s, y - 5 * s), (x + 5 * s, y - 2 * s), (x - 5 * s, y - 2 * s)], PORCELAIN, 2, g)
    c.ball(x, y + 1 * s, 5 * s, 4 * s, PORCELAIN, 6, bias=.2, grp=g)
    ln = 10 if reach else 6
    for i in range(4):
        fx = x + (-4 + i * 2.7) * s
        tip = (fx + (-1.5 + i) * s * (1.4 if reach else .4), y + (3 + ln) * s)
        c.limb((fx, y + 3 * s), tip, 1.1 * s, .7 * s, PORCELAIN, 3 if i < 2 else 2, g)
    c.limb((x - 5 * s * f, y + 1 * s), (x - 9 * s * f, y + 6 * s), 1.2 * s, .8 * s, PORCELAIN, 3, g)
    return g


def bone(c, a, b, g, shade=2):
    c.limb(a, b, .9, .8, GUN, shade, g)


def claw(c, h, down=True):
    for dx in (-2, 0, 2):
        c.line(h, (h[0] + dx, h[1] + (4 if down else -4)), STEELHI, .95)


def doll_head(c, x, y, r=7.0, g=None):
    g = c.ball(x, y, r, r * 1.08, PORCELAIN, 8, bias=.35, grp=g)
    # top hat, knocked crooked
    c.poly([(x - 6, y - 6), (x + 5, y - 8), (x + 5.5, y - 6.5), (x - 5.5, y - 4.5)], VOID, 2, g)
    c.poly([(x - 4, y - 7), (x + 3, y - 8.4), (x + 1.5, y - 17), (x - 4.5, y - 15.5)], VOID, 1, g)
    c.poly([(x - 4.2, y - 9.5), (x + 2.6, y - 10.8), (x + 2.4, y - 9.6), (x - 4, y - 8.3)], REDSTAR, 1, g)
    # sockets and the grin, cut into the same porcelain (no seam)
    c.ball(x - 3, y - .5, 2.3, 2.7, VOID, 4, bias=-3, grp=g, speck=0)
    c.ball(x + 3, y - .5, 2.1, 2.5, VOID, 4, bias=-3, grp=g, speck=0)
    c.poly([(x - 5.5, y + 3), (x + 5.5, y + 3), (x + 4, y + 5.8), (x, y + 6.8), (x - 4, y + 5.8)], VOID, 0, g, 0)
    for i in range(6):
        tx = x - 4.2 + i * 1.7
        c.dot(tx, y + 3.6, (240, 236, 228))
        if i % 2:
            c.dot(tx, y + 5.6, (200, 196, 190))
    # one live pinprick, one dead eye
    c.glow(x - 3, y - .5, 2.4, (255, 60, 60), top=True, core=(255, 255, 255))
    c.dot(x + 3, y, (150, 30, 40))
    # hinge lines of a ventriloquist jaw, and a crack across the brow
    c.line((x - 5.5, y + 3), (x - 4.5, y + 8), (40, 32, 52))
    c.line((x + 5.5, y + 3), (x + 4.5, y + 8), (40, 32, 52))
    for a, b in [((x + 1, y - 7), (x + 2, y - 4)), ((x + 2, y - 4), (x + 1, y - 2)), ((x + 2, y - 4), (x + 4, y - 3))]:
        c.line(a, b, (40, 32, 52))
    return g


def doll(c, collapsed=False):
    if not collapsed:
        head = (38, 29)
        sh_l, sh_r, el_l, el_r, hd_l, hd_r = (30, 42), (47, 41), (25, 56), (53, 55), (22, 70), (56, 69)
        hip_l, hip_r, kn_l, kn_r, ft_l, ft_r = (34, 62), (43, 62), (31, 77), (47, 77), (30, 92), (49, 92)
        coat = [(28, 39), (49, 38), (52, 57), (55, 66), (51, 63), (48, 68), (44, 63), (40, 69), (36, 63),
                (32, 68), (28, 62), (24, 66), (26, 55)]
    else:
        head = (20, 84)
        sh_l, sh_r, el_l, el_r, hd_l, hd_r = (28, 82), (40, 80), (16, 94), (48, 70), (8, 96), (56, 61)
        hip_l, hip_r, kn_l, kn_r, ft_l, ft_r = (48, 86), (50, 82), (58, 92), (62, 84), (70, 96), (72, 88)
        coat = [(26, 78), (44, 76), (52, 84), (50, 92), (44, 89), (40, 94), (34, 90), (28, 94), (24, 88)]
    g = c.group()
    bone(c, hip_r, kn_r, g, 1); bone(c, kn_r, ft_r, g, 1)
    bone(c, sh_r, el_r, g, 1); bone(c, el_r, hd_r, g, 1)
    for p in (kn_r, el_r):
        c.ball(*p, 1.4, palette=STEEL, sectors=4, grp=g)
    cg = c.group()
    c.poly(coat, VOID, 2, cg, .12)
    c.poly(coat[:2] + [((coat[0][0] + coat[1][0]) / 2, coat[1][1] + 18)], VOID, 3, cg, .12)
    c.dot(coat[0][0] + 6, coat[0][1] + 6, (200, 170, 90)); c.dot(coat[0][0] + 6, coat[0][1] + 11, (200, 170, 90))
    g2 = c.group()
    bone(c, hip_l, kn_l, g2, 3); bone(c, kn_l, ft_l, g2, 3)
    bone(c, sh_l, el_l, g2, 3); bone(c, el_l, hd_l, g2, 3)
    for p in (sh_l, el_l, kn_l, hip_l):
        c.ball(*p, 1.5, palette=STEEL, sectors=4, bias=.4, grp=g2)
    claw(c, hd_l, True); claw(c, hd_r, not collapsed)
    for f in (ft_l, ft_r):
        c.poly([(f[0] - 3, f[1] - 1), (f[0] + 2, f[1] - 1), (f[0] + 2, f[1] + 1.5), (f[0] - 3, f[1] + 1.5)], VOID, 2)
    neck = (head[0] + 1, head[1] + 9) if not collapsed else (head[0] + 7, head[1])
    c.line(neck, ((sh_l[0] + sh_r[0]) / 2, (sh_l[1] + sh_r[1]) / 2), STEELHI, .9, top=False)
    doll_head(c, *head)
    return dict(head=(head[0], head[1] - 16), hd_l=hd_l, hd_r=hd_r, kn_l=kn_l, kn_r=kn_r)


def puppeteer():
    a = Canvas(76, 100, 21)
    spotlight(a, 38, 30)
    bar = a.poly([(10, 10), (66, 10), (66, 13), (10, 13)], WOOD, 1)
    a.poly([(10, 10), (66, 10), (66, 11), (10, 11)], WOOD, 2, bar)
    glove(a, 16, 9); glove(a, 60, 9, flip=True)
    p = doll(a)
    for top_x, tgt in [(20, p['hd_l']), (29, p['kn_l']), (38, p['head']), (47, p['kn_r']), (57, p['hd_r'])]:
        a.line((top_x, 13), tgt, STRING, .4)
    a.finish()

    b = Canvas(76, 100, 22)
    spotlight(b, 30, 34, a=.05)
    glove(b, 66, 10, .8, flip=True)
    glove(b, 34, 22, 2.0, reach=True)
    doll(b, collapsed=True)
    for x0, x1 in [(12, 18), (40, 30), (60, 64)]:
        b.line((x0, 62), (x1, 76), STRING, .4, dash=(2, 1))
    b.finish()
    return 'Puppeteer', 'cut the strings, then fight the hands', [
        (a, 'phase 1: the show'), (b, 'phase 2: the hands come down')]


# 3. Reckoner: the ibis-headed timekeeper ---------------------------------------------
# After Thoth, the Egyptian reckoner of time and the moon. It holds the hourglass whose neck is
# the weak point. No scales here: the scales belong to the Arbiter.
LAPIS = pal('#060a24', '#121c52', '#22348e', '#3e5ccc', '#90aaff')
OBSIDIAN = pal('#06060e', '#141422', '#262640', '#46466a', '#8080aa')
LINEN = pal('#2a2418', '#5a5040', '#a89c84', '#e0d6c0', '#fffaf0')
TURQ = pal('#042824', '#0a5a50', '#18a090', '#50e0c8', '#c0fff0')
GOLDLINE = (240, 196, 80)


def stripes(c, pts, rgb, every=3, a=1.0, grp=None):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]

    def run():
        for y in range(int(min(ys)), int(max(ys)) + 1):
            if y % every:
                continue
            for x in range(int(min(xs)), int(max(xs)) + 1):
                if grp and not (0 <= x < c.w and 0 <= y < c.h and c.g[y * c.w + x] == grp):
                    continue
                if inside(x + .5, y + .5, pts) and inside(x - .5, y + .5, pts) and inside(x + 1.5, y + .5, pts):
                    c.blend(x, y, rgb, a)
    c.top.append(run)


def semi(cx, cy, rx, ry, n=12):
    return [(cx + math.cos(math.pi * i / n) * rx, cy + math.sin(math.pi * i / n) * ry) for i in range(n + 1)]


def small_hourglass(c, cx, cy, s=1.0, cracked=False):
    g = c.group()
    c.limb((cx - 6.5 * s, cy - 12 * s), (cx - 6.5 * s, cy + 12 * s), .7 * s, .7 * s, BRASS, 3, g)
    c.limb((cx + 6.5 * s, cy - 12 * s), (cx + 6.5 * s, cy + 12 * s), .7 * s, .7 * s, BRASS, 2, g)
    gl = c.group()
    c.poly([(cx - 5.5 * s, cy - 12 * s), (cx + 5.5 * s, cy - 12 * s), (cx + 1 * s, cy - .5 * s), (cx - 1 * s, cy - .5 * s)], GLASS, 1, gl, 0)
    c.poly([(cx - 1 * s, cy + .5 * s), (cx + 1 * s, cy + .5 * s), (cx + 5.5 * s, cy + 12 * s), (cx - 5.5 * s, cy + 12 * s)], GLASS, 1, gl, 0)
    c.poly([(cx - 1.2 * s, cy - 1.5 * s), (cx + 1.2 * s, cy - 1.5 * s), (cx + 1.2 * s, cy + 1.5 * s), (cx - 1.2 * s, cy + 1.5 * s)], GLASS, 2, gl, 0)
    top = 5 if cracked else 8.5
    c.poly([(cx - top * .5 * s, cy - top * s), (cx + top * .5 * s, cy - top * s), (cx + .7 * s, cy - 1.5 * s), (cx - .7 * s, cy - 1.5 * s)], FIRE, 3, c.group(), .1)
    pile = 7 if cracked else 4.5
    c.poly([(cx - 5 * s, cy + 11.5 * s), (cx + 5 * s, cy + 11.5 * s), (cx, cy + (11.5 - pile) * s)], FIRE, 2, c.group(), .1)
    cap = c.group()
    for yy in (-14.5, 12):
        c.poly([(cx - 8 * s, cy + yy * s), (cx + 8 * s, cy + yy * s), (cx + 7 * s, cy + (yy + 2.5) * s), (cx - 7 * s, cy + (yy + 2.5) * s)],
               BRASS, 3 if yy < 0 else 2, cap)
    c.line((cx, cy), (cx, cy + 8 * s), (255, 200, 90), 1)
    c.line((cx - 4.5 * s, cy - 11 * s), (cx - 2.5 * s, cy - 5 * s), (220, 250, 255), .6)
    c.glow(cx, cy, 4 * s, (255, 210, 120), top=True)
    if cracked:
        for pts in [[(cx + 3 * s, cy - 11 * s), (cx + 1 * s, cy - 8 * s), (cx + 3 * s, cy - 5 * s)],
                    [(cx - 4 * s, cy + 6 * s), (cx - 1 * s, cy + 8 * s), (cx - 3 * s, cy + 11 * s)]]:
            for p, q in zip(pts, pts[1:]):
                c.line(p, q, (240, 250, 255), .95)
    return g


def reckoner(c, cracked=False):
    c.cx, c.cy = 46, 50
    # moon disc on a crescent, behind the head
    c.glow(46, 6, 9, (210, 220, 255))
    c.ball(46, 6, 4.5, palette=WHITE, sectors=6, bias=.5)
    outer = semi(46, 8, 7, 5)
    inner = semi(46, 7, 5, 2.5)[::-1]
    c.poly(outer + inner, BRASS, 3)
    # was-sceptre in the far hand
    sg = c.group()
    c.limb((62, 12), (62, 97), .9, .9, BRASS, 2, sg)
    c.poly([(60, 13), (66, 9), (65, 12), (62, 15)], BRASS, 3, sg)
    c.line((62, 97), (60, 99), GOLDLINE); c.line((62, 97), (64, 99), GOLDLINE)
    # far arm, far leg
    fa = c.group()
    c.limb((54, 40), (61, 50), 2.2, 1.9, OBSIDIAN, 1, fa); c.ball(61, 50, 2.3, palette=OBSIDIAN, sectors=4, grp=fa)
    c.limb((50, 72), (52, 93), 2.2, 1.8, OBSIDIAN, 1, fa)
    c.poly([(48, 93), (56, 93), (57, 96), (47, 96)], OBSIDIAN, 1, fa)
    # nemes headdress
    nem = [(39, 15), (53, 15), (58, 42), (50, 43), (46, 28)]
    ng = c.poly(nem, LAPIS, 2)
    stripes(c, nem, GOLDLINE, 3, grp=ng)
    # torso, kilt, near leg
    t = c.group()
    c.poly([(37, 36), (55, 36), (53, 58), (39, 58)], OBSIDIAN, 2, t)
    c.poly([(37, 36), (46, 36), (46, 58), (39, 58)], OBSIDIAN, 3, t)
    k = c.group()
    c.poly([(38, 58), (54, 58), (58, 74), (34, 74)], LINEN, 3, k)
    c.poly([(46, 58), (54, 58), (58, 74), (46, 74)], LINEN, 2, k)
    stripes(c, [(38, 61), (54, 61), (58, 74), (34, 74)], (150, 140, 120), 3, .5)
    c.poly([(37, 57), (55, 57), (55, 60), (37, 60)], BRASS, 3)
    nl = c.group()
    c.limb((42, 72), (40, 93), 2.3, 1.9, OBSIDIAN, 3, nl)
    c.poly([(34, 93), (43, 93), (44, 96), (33, 96)], OBSIDIAN, 3, nl)
    c.line((38, 89), (42, 89), GOLDLINE); c.line((49, 89), (54, 89), GOLDLINE)
    # broad collar
    for rx, ry, palette, sh in [(12, 8, BRASS, 3), (10, 6.2, TURQ, 3), (8, 4.5, BRASS, 4), (6, 3, LAPIS, 3)]:
        c.poly(semi(46, 34, rx, ry), palette, sh)
    # neck and ibis head with its long curved beak
    hg = c.group()
    c.limb((46, 25), (46, 34), 2.4, 3, OBSIDIAN, 2, hg)
    c.ball(44, 20, 6.5, 5.5, LAPIS, 6, bias=.6, grp=hg)
    bg = c.group()
    c.limb((38, 22), (31, 25), 1.7, 1.3, BRASS, 3, bg)
    c.limb((31, 25), (24, 29), 1.3, 1.0, BRASS, 3, bg)
    c.limb((24, 29), (19, 34), 1.0, .5, BRASS, 2, bg)
    c.glow(42, 20, 2.6, (80, 255, 220), top=True)
    if cracked:
        c.glow(42, 20, 4.5, (255, 90, 60), top=True)
    # near arm holding the hourglass out toward you
    small_hourglass(c, 15, 54, .9, cracked)
    na = c.group()
    c.limb((38, 39), (30, 50), 2.5, 2.1, OBSIDIAN, 3, na)
    c.limb((30, 50), (22, 53), 2.1, 1.8, OBSIDIAN, 3, na)
    c.ball(21, 53, 2.4, palette=OBSIDIAN, sectors=4, bias=.4, grp=na)
    c.line((30, 47), (32, 51), GOLDLINE); c.line((25, 51), (25, 55), GOLDLINE)
    if cracked:
        for x, y in [(6, 70), (12, 76), (4, 82), (16, 84), (9, 90)]:
            c.glow(x, y, 3.2, (255, 140, 60))
            c.ball(x, y, 1.7, palette=CHAR, sectors=4, bias=.5)
        for x, y in [(10, 66), (14, 72), (7, 76), (18, 79)]:
            c.dot(x, y, (255, 190, 90))


def reckoner_boss():
    a = Canvas(72, 100, 31); reckoner(a); a.finish()
    ghost = Canvas(72, 100, 33); reckoner(ghost); ghost.finish()
    for i, col in enumerate(ghost.c):            # ghost health: the rewind echo
        if col:
            lum = (col[0] * 3 + col[1] * 4 + col[2]) / 8
            ghost.c[i] = (int(90 + lum * .5), int(70 + lum * .5), 255, int(col[3] * .55))
    b = Canvas(72, 100, 32); reckoner(b, cracked=True); b.finish()
    return 'Reckoner', 'ibis-headed timekeeper: damage rewinds unless locked in at the neck', [
        (a, 'phases 1-2: the hourglass runs'), (ghost, 'rewind echo (ghost health)'),
        (b, 'phase 3: cracked glass, leaking clusters')]


# 4. Ironclad -----------------------------------------------------------------------
def ironclad(c, purged=False):
    c.cx, c.cy = 36, 40
    armour = CHAR if purged else GUN
    # thrusters (behind)
    tg = c.group()
    c.poly([(46, 20), (56, 18), (59, 40), (49, 42)], GUN, 1, tg)
    c.poly([(51, 40), (57, 40), (56, 45), (52, 45)], GUN, 0, tg)
    c.glow(54, 48, 6 if purged else 4, (255, 140, 60))
    # far leg and far arm
    lg = c.group()
    c.limb((42, 54), (46, 67), 3.2, 2.6, armour, 1, lg); c.limb((46, 67), (45, 80), 2.6, 2.4, armour, 1, lg)
    c.poly([(40, 79), (51, 79), (52, 83), (39, 83)], armour, 1, lg)
    # pelvis
    c.poly([(30, 48), (46, 48), (44, 56), (32, 56)], GUN, 1)
    # near leg with thigh plate
    nl = c.group()
    c.limb((33, 54), (29, 67), 3.4, 2.8, armour, 2, nl); c.limb((29, 67), (28, 80), 2.8, 2.6, armour, 2, nl)
    c.poly([(22, 79), (34, 79), (35, 83), (21, 83)], armour, 2, nl)
    if not purged:
        c.poly([(28, 52), (37, 52), (35, 63), (28, 62)], GUN, 3)
        c.poly([(25, 66), (32, 65), (33, 74), (26, 75)], GUN, 3)
    # torso
    t = c.group()
    if purged:
        c.poly([(29, 28), (46, 26), (47, 47), (31, 48)], CHAR, 1, t)
        c.limb((38, 28), (38, 46), 1.2, 1.2, CHAR, 3, t)
    else:
        c.poly([(26, 26), (38, 24), (38, 47), (30, 48)], GUN, 3, t)
        c.poly([(38, 24), (48, 23), (50, 46), (38, 47)], GUN, 2, t)
        c.poly([(28, 38), (48, 37), (48, 39), (28, 40)], GUN, 1, t)
    # head
    h = c.group()
    c.poly([(32, 12), (42, 10), (46, 17), (41, 23), (32, 22)], GUN if not purged else CHAR, 3, h)
    c.poly([(40, 11), (49, 5), (46, 9), (44, 13)], GUN, 2, h)          # one swept-back crest
    c.line((33, 17), (38, 16), (110, 240, 255), 1, halo=(60, 160, 220))
    # far arm with rifle
    fa = c.group()
    c.limb((48, 28), (51, 39), 2.6, 2.2, armour, 1, fa); c.limb((51, 39), (42, 42), 2.2, 2, armour, 1, fa)
    if not purged:
        c.limb((44, 42), (14, 44), 1.8, 1.6, GUN, 1, fa)
        c.poly([(14, 42), (18, 42), (18, 46), (14, 46)], GUN, 0, fa)
        c.ball(49, 23, 5, palette=GUN, sectors=6, bias=-.6)
    # near arm: shield or blade
    na = c.group()
    c.limb((26, 28), (22, 40), 3, 2.6, armour, 3, na); c.limb((22, 40), (18, 44), 2.6, 2.4, armour, 3, na)
    if not purged:
        sg = c.group()
        c.poly([(6, 28), (19, 26), (21, 50), (13, 58), (5, 50)], GUN, 3, sg)
        c.poly([(13, 27), (19, 26), (21, 50), (13, 58)], GUN, 2, sg)
        c.ring(13, 42, 4, 4, (239, 185, 99), .9)
        for x, y in [(8, 31), (17, 30), (8, 49), (18, 48), (13, 55)]:
            c.dot(x, y, (200, 210, 240))
        c.poly([(20, 18), (32, 16), (35, 28), (22, 32)], GUN, 3)        # near pauldron
        c.dot(24, 20, (200, 210, 240)); c.dot(31, 19, (200, 210, 240))
        for x, y in [(28, 27), (35, 27), (31, 45), (44, 26), (46, 44)]:
            c.dot(x, y, (180, 196, 236))
    else:
        c.glow(38, 37, 9, (255, 120, 40), top=True)
        c.ball(38, 37, 3.5, palette=FIRE, sectors=6, bias=1)
        c.line((18, 44), (2, 8), (255, 120, 230), 1, width=2, halo=(220, 60, 200))
        c.line((18, 44), (3, 9), (255, 240, 255), 1)
        for x, y in [(10, 60), (6, 72), (58, 62), (62, 30)]:          # purged plates fly off
            c.poly([(x, y), (x + 5, y - 1), (x + 6, y + 4), (x + 1, y + 5)], GUN, 3)


def ironclad_boss():
    a = Canvas(64, 86, 41); ironclad(a); a.finish()
    b = Canvas(64, 86, 42); ironclad(b, purged=True); b.finish()
    return 'Ironclad', 'armour plates take 3 hits; Beam strips one', [
        (a, 'phases 1-2: armoured, rifle + shield'), (b, 'phase 3: armour purge, blade')]


# 5. Umbra --------------------------------------------------------------------------
VANGUARD = [(0, 5), (6, 5), (4, 0), (10, 1), (15, 5), (21, 6), (24, 7), (24, 9), (21, 10), (15, 11), (10, 15),
            (4, 16), (6, 11), (0, 11)]


def ship(c, ox, oy, s, face_left, dark):
    def P(x, y):
        return (ox + ((24 - x) if face_left else x) * s, oy + y * s)
    palette = VOID if dark else HULL
    g = c.group()
    top = [P(x, min(y, 8)) for x, y in VANGUARD]
    c.poly([P(x, y) for x, y in VANGUARD], palette, 2 if dark else 3, g)
    c.poly([P(0, 5), P(6, 5), P(4, 0), P(10, 1), P(15, 5), P(21, 6), P(24, 7), P(24, 8), P(0, 8)], palette, 4 if dark else 4, g)
    c.poly([P(3, 6), P(6, 6), P(6, 10), P(3, 10)], palette, 1, g)
    eye = (255, 60, 90) if dark else (112, 217, 237)
    c.line(P(12, 7), P(17, 7), eye, 1, width=max(1, int(s)), halo=(200, 30, 80) if dark else (60, 160, 220))
    c.dot(*P(20, 8), (255, 255, 255) if not dark else (255, 120, 160))
    return g


def umbra():
    a = Canvas(76, 44, 51, rim=(240, 96, 204))
    for i in range(14):
        a.glow(58 + i * 1.3, 22 + math.sin(i) * 1.5, 3.5 - i * .2, (140, 60, 220))
    ship(a, 8, 6, 2.0, True, True)
    for x, y in [(16, 36), (22, 38)]:
        a.glow(x, y, 3, (240, 96, 204))
        a.ball(x, y, 2, palette=MAG, sectors=4)
    a.finish()

    b = Canvas(84, 44, 52, rim=(240, 96, 204))
    b.line((42, 0), (42, 44), (200, 200, 255), .6, dash=(2, 2), top=False)
    ship(b, 2, 14, 1.4, False, False)
    ship(b, 48, 14, 1.4, True, True)
    b.finish()

    c = Canvas(76, 44, 53, rim=(240, 96, 204))
    ship(c, 14, 6, 2.0, True, True)
    c.finish()
    rnd = random.Random(5)
    for i, col in enumerate(c.c):                # mirror shatter: crack lines through the ship
        x, y = i % c.w, i // c.w
        if col and ((x - y * .6) % 9 < .8 or (x + y * 1.4) % 13 < .8):
            c.c[i] = (230, 230, 255, 255)
        elif col and rnd.random() < .08:
            c.c[i] = None
    return 'Umbra', 'your loadout, inverted: mirror, echo, hunt', [
        (a, 'your hull, inverted, laying mines'), (b, 'phase 1: mirror line'), (c, 'defeat: shatters like a mirror')]


# 6. Arbiter ------------------------------------------------------------------------
# A robed colossus behind a halo. One head, three masks: Wrath (left profile), Law (front),
# Mercy (right profile). It holds the scales out in one hand and a gavel in the other.
WRATH = REDSTAR
LAW = ICE
MERCY = BRASS
EYES = {'law': (120, 240, 255), 'wrath': (255, 210, 110), 'mercy': (255, 230, 150)}
HALOS = {'law': (60, 140, 220), 'wrath': (255, 60, 40), 'mercy': (230, 170, 60)}


def mask(c, x, y, s, palette, kind, view='front'):
    def P(px, py):
        return (x + px * s, y + py * s)
    g = c.group()
    eye, halo = EYES[kind], HALOS[kind]
    if view == 'front':
        c.poly([P(-8, -10), P(0, -10), P(0, 13), P(-7, 8), P(-10, -2)], palette, 4, g)
        c.poly([P(0, -10), P(8, -10), P(10, -2), P(7, 8), P(0, 13)], palette, 2, g)
        c.poly([P(-9, -4), P(9, -4), P(9, -2.5), P(-9, -2.5)], palette, 1, g, 0)
        c.poly([P(-1, -2), P(1, -2), P(1.5, 4), P(-1.5, 4)], palette, 3, g, 0)
        for sx in (-1, 1):
            c.poly([P(sx * 2, -2.5), P(sx * 7, -2.5), P(sx * 6.5, 0.5), P(sx * 2.5, 0.5)], VOID, 0, g, 0)
        if kind == 'law':
            for sx in (-1, 1):
                c.line(P(sx * 2.5, -1), P(sx * 6.5, -1), eye, 1, halo=halo)
            c.line(P(-3, 7), P(3, 7), (20, 30, 70))
        elif kind == 'wrath':
            for sx in (-1, 1):
                c.line(P(sx * 6.5, -2.5), P(sx * 2.5, 0), eye, 1, halo=halo)
            c.poly([P(-4, 6), P(4, 6), P(3, 9), P(-3, 9)], VOID, 0, g, 0)
            for i in range(4):
                c.dot(*P(-3 + i * 2, 6.5), (240, 220, 200))
        else:
            for sx in (-1, 1):
                c.line(P(sx * 2.5, -.5), P(sx * 6.5, -.5), (110, 60, 10))
                c.dot(*P(sx * 6.5, -1.5), (110, 60, 10))
            c.line(P(-3, 7), P(3, 7), (110, 60, 10))
            c.dot(*P(-3.5, 6), (110, 60, 10)); c.dot(*P(3.5, 6), (110, 60, 10))
    else:
        f = -1 if view == 'left' else 1
        pts = [P(-3 * f, -10), P(4 * f, -10), P(5 * f, 8), P(1 * f, 12), P(-2 * f, 9), P(-3 * f, 5),
               P(-7 * f, 2), P(-4 * f, -1), P(-5 * f, -4)]
        c.poly(pts, palette, 3 if f < 0 else 1, g)
        c.poly([P(-5 * f, -4), P(4 * f, -4), P(4 * f, -2.5), P(-4 * f, -2.5)], palette, 0 if f > 0 else 1, g, 0)
        c.poly([P(-3.5 * f, -2.5), P(0, -2.5), P(0, .5), P(-3 * f, .5)], VOID, 0, g, 0)
        if kind == 'wrath':
            c.line(P(-.5 * f, -2.5), P(-3 * f, 0), eye, 1, halo=halo)
            c.poly([P(-3 * f, 7), P(1 * f, 7), P(0, 9)], VOID, 0, g, 0)
        elif kind == 'mercy':
            c.line(P(-3 * f, -.5), P(0, -.5), (110, 60, 10))
            c.line(P(-2.5 * f, 7), P(0, 7.5), (110, 60, 10))
        else:
            c.line(P(-3 * f, -1), P(0, -1), eye, 1, halo=halo)
    return g


def scales(c, hx, hy, tilt):
    c.line((hx, hy + 2), (hx, hy + 8), GOLDLINE, 1, top=False)
    g = c.group()
    l, r = (hx - 14, hy + 9 + tilt), (hx + 14, hy + 9 - tilt)
    c.limb(l, r, 1.1, 1.1, BRASS, 3, g)
    c.gem(hx, hy + 9, 2.6, BRASS, 6)
    for end in (l, r):
        bx, by = end[0], end[1] + 14
        c.line(end, (bx - 5, by), GOLDLINE, .9, top=False); c.line(end, (bx + 5, by), GOLDLINE, .9, top=False)
        c.poly([(bx - 7, by), (bx + 7, by), (bx + 4, by + 3.5), (bx - 4, by + 3.5)], BRASS, 3)
    c.glow(l[0], l[1] + 12, 4.5, (240, 96, 204), top=True)      # the magnet weight in the heavy pan
    c.dot(l[0], l[1] + 12, (255, 220, 250))


def robe(c, top, bottom, x0, x1, b0, b1, shades, g):
    n = len(shades)
    for i, sh in enumerate(shades):
        t0, t1 = i / n, (i + 1) / n
        c.poly([(x0 + (x1 - x0) * t0, top), (x0 + (x1 - x0) * t1, top),
                (b0 + (b1 - b0) * t1, bottom), (b0 + (b1 - b0) * t0, bottom)], VIOLET, sh, g, .05)


def arbiter():
    a = Canvas(112, 140, 61)
    # halo
    a.glow(60, 32, 30, (255, 190, 110))
    for r in (25, 26):
        a.ring(60, 32, r, r, (240, 196, 80), 1, top=False)
    for i in range(16):
        ang = i / 16 * math.tau
        a.line((60 + math.cos(ang) * 27, 32 + math.sin(ang) * 27), (60 + math.cos(ang) * 30, 32 + math.sin(ang) * 30),
               (240, 196, 80), .9, top=False)
    # gavel arm (behind the robe edge) and robe
    ga = a.group()
    a.poly([(86, 54), (94, 58), (102, 42), (96, 38)], VIOLET, 2, ga)
    a.ball(100, 39, 3, palette=BRASS, sectors=4, grp=ga)
    a.limb((100, 39), (92, 22), .9, .9, CHAR, 3)
    a.limb((86, 18), (98, 24), 3, 3, CHAR, 2)
    a.line((88, 18), (97, 23), GOLDLINE, .8); a.line((86, 22), (95, 27), GOLDLINE, .8)
    rb = a.group()
    robe(a, 52, 138, 30, 90, 16, 104, [3, 3, 2, 2, 1, 1, 1], rb)
    a.poly([(57, 66), (63, 66), (66, 138), (54, 138)], BRASS, 3, rb, .04)
    a.poly([(16, 134), (104, 134), (104, 138), (16, 138)], BRASS, 2, rb, .04)
    # veil behind the head, mantle over the shoulders
    a.poly([(46, 22), (74, 22), (82, 54), (38, 54)], VOID, 1)
    mt = a.group()
    a.poly([(30, 50), (90, 50), (82, 63), (60, 68), (38, 63)], VIOLET, 1, mt)
    a.poly([(30, 50), (60, 50), (60, 68), (38, 63)], VIOLET, 2, mt)
    a.line((38, 63), (60, 68), GOLDLINE, .9); a.line((60, 68), (82, 63), GOLDLINE, .9)
    # the scales arm, reaching out toward you
    sa = a.group()
    a.poly([(30, 52), (40, 60), (22, 86), (12, 82)], VIOLET, 3, sa)
    a.poly([(12, 82), (22, 86), (21, 89), (11, 85)], BRASS, 3, sa)
    a.ball(16, 89, 3, palette=BRASS, sectors=4, bias=.4, grp=sa)
    scales(a, 16, 90, 3)
    # three masks on one head, then the mitre
    mask(a, 47, 36, .95, WRATH, 'wrath', 'left')
    mask(a, 73, 36, .95, MERCY, 'mercy', 'right')
    mask(a, 60, 35, 1.05, LAW, 'law', 'front')
    cr = a.group()
    a.poly([(48, 24), (51, 9), (55, 20), (60, 3), (65, 20), (69, 9), (72, 24)], BRASS, 3, cr)
    a.poly([(60, 3), (65, 20), (69, 9), (72, 24), (60, 24)], BRASS, 2, cr)
    a.poly([(47, 22), (73, 22), (73, 25), (47, 25)], BRASS, 2, cr)
    for x, y, k in [(51, 13, 'wrath'), (60, 9, 'law'), (69, 13, 'mercy')]:
        a.glow(x, y, 2.5, HALOS[k], top=True, core=EYES[k])
    a.finish()

    b = Canvas(112, 60, 62)
    for x, y, palette, kind in [(20, 34, WRATH, 'wrath'), (56, 24, LAW, 'law'), (92, 34, MERCY, 'mercy')]:
        b.glow(x, y, 17, HALOS[kind])
        b.ring(x, y, 14, 14, (240, 196, 80), .9, top=False)
        mask(b, x, y, 1.0, palette, kind, 'front')
        g = b.group()
        b.poly([(x - 8, y - 9), (x - 5, y - 18), (x, y - 12), (x + 5, y - 18), (x + 8, y - 9)], BRASS, 3, g)
    for a1, a2 in [((20, 34), (56, 24)), ((56, 24), (92, 34)), ((92, 34), (20, 34))]:
        b.line(a1, a2, (220, 200, 255), .3, dash=(2, 2), top=False)
    b.finish()
    return 'Arbiter', 'only the face turned to you can be hurt; the scales pull', [
        (a, 'the court: wrath / law / mercy, scales and gavel'), (b, 'phase 3: the masks split into three heads')]


# ============================================================================ sheets
def boss_sheet(num, name, sub, states, q):
    pad = 6 * q
    head = 26 * q // 4 + 18
    w = pad + sum(cv.w * q + pad for cv, _ in states)
    w = max(w, 4 * 2 * (len(f'{num}. {name}') + len(sub)) + 2 * pad)
    h = head + max(cv.h for cv, _ in states) * q + 50 + pad
    s = Sheet(w, h)
    s.text(f'{num}. {name}', pad, 8, 3)
    s.text(sub, pad + 4 * 3 * (len(name) + 4), 11, 2, DIM)
    x = pad
    for cv, cap in states:
        s.blit(cv, x, head, q)
        width = max(8, (cv.w * q) // 8)
        words, lines = cap.split(), ['']
        for word in words:
            if len(lines[-1]) + len(word) + 1 > width and lines[-1]:
                lines.append('')
            lines[-1] = (lines[-1] + ' ' + word).strip()
        for k, ln in enumerate(lines):
            s.text(ln, x, head + cv.h * q + 8 + k * 14, 2, DIM)
        x += cv.w * q + pad
    return s


def stack(sheets):
    w = max(s.w for s in sheets)
    h = sum(s.h for s in sheets)
    out = Sheet(w, h)
    y = 0
    for s in sheets:
        for row in range(s.h):
            out.p[(y + row) * w:(y + row) * w + s.w] = s.p[row * s.w:(row + 1) * s.w]
        y += s.h
    return out


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    bosses = [syzygy, puppeteer, reckoner_boss, ironclad_boss, umbra, arbiter]
    overview = []
    for n, make in enumerate(bosses, 1):
        name, sub, states = make()
        big = boss_sheet(n, name, sub, states, 4)
        png(OUT / f'{n}-{name.lower()}.png', big.w, big.h, big.p)
        overview.append(boss_sheet(n, name, sub, states, 2))
    ov = stack(overview)
    png(OUT / 'act2-bosses-overview.png', ov.w, ov.h, ov.p)
    print('wrote', sorted(p.name for p in OUT.iterdir()))
