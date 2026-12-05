"""Draft art for the S7 Endless run upgrades (nextSteps.md S7): Wingman, Overclock, Anchor.

Writes assets/powerups/drafts/: a 12x12 pickup and a 7x7 HUD glyph per upgrade, plus
powerups-sheet.png, an 8x preview beside the existing pickups for comparison.
No image dependencies; palette and helpers match tools/make-assets.py.

Run upgrades share one frame that the timed pickups do not have: white corner studs,
so "this lasts the whole run" reads by shape, not colour alone.
"""
from pathlib import Path
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/powerups/drafts'
PALETTE = {
    'outline': '#111b27', 'hull0': '#536976', 'hull1': '#9cafb6', 'hull2': '#dae4e1',
    'white': '#f2f1df', 'cyan0': '#205d78', 'cyan': '#70d9ed',
    'amber0': '#9d502e', 'amber': '#efb963',
    'red0': '#7a1f33', 'red': '#e0424f', 'red1': '#ff8a85',
    # New hues for the run upgrades (draft).
    'violet0': '#4a2d78', 'violet': '#b48cf2', 'violet1': '#dcc8ff',
    'green0': '#1d5a44', 'green': '#6ee0a2', 'green1': '#c4f7d8',
    'gold0': '#7a5b1a', 'gold': '#f2cf63', 'gold1': '#fff0b0',
    'sky': '#0b1222',
}


def rgba(value):
    value = value.lstrip('#')
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


def png(path, width, height, pixels):
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)
    raw = b''.join(b'\0' + bytes(sum(pixels[y * width:(y + 1) * width], ())) for y in range(height))
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))
                     + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


class Sprite:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.p = [(0, 0, 0, 0)] * (w * h)

    def put(self, x, y, color):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.p[y * self.w + x] = rgba(PALETTE.get(color, color))

    def rect(self, x, y, w, h, color):
        for j in range(y, y + h):
            for i in range(x, x + w):
                self.put(i, j, color)

    def grid(self, ox, oy, rows, colors):
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if c in colors:
                    self.put(ox + x, oy + y, colors[c])


def frame(s, rim, studs):
    """The pickup frame from make-assets.py, optionally with run-upgrade corner studs."""
    s.rect(2, 0, 8, 1, 'outline'); s.rect(2, 11, 8, 1, 'outline')
    s.rect(0, 2, 1, 8, 'outline'); s.rect(11, 2, 1, 8, 'outline')
    s.rect(1, 1, 10, 10, rim)
    s.rect(2, 2, 8, 8, 'outline')
    if studs:
        for x, y in [(1, 1), (10, 1), (1, 10), (10, 10)]:
            s.put(x, y, 'white')


# --- Existing timed pickups, redrawn for the comparison row only ---------------------------
def existing(kind):
    s = Sprite(12, 12)
    frame(s, {'multishot': 'amber0', 'doublefire': 'cyan0', 'health': 'red0'}[kind], False)
    if kind == 'doublefire':
        for y in [4, 7]:
            s.put(3, y, 'cyan0'); s.rect(4, y, 4, 1, 'cyan'); s.put(8, y, 'white')
            s.put(7, y - 1, 'cyan0'); s.put(7, y + 1, 'cyan0')
    elif kind == 'multishot':
        for y in [3, 5, 7]:
            s.rect(4, y, 4, 1, 'amber')
        s.put(8, 2, 'amber'); s.put(8, 8, 'amber'); s.put(8, 5, 'white')
    else:
        s.grid(2, 3, ['.##..##.', '########', '########', '########', '.######.', '..####..', '...##...'],
               {'#': 'red'})
        s.put(3, 4, 'red1'); s.put(4, 4, 'red1'); s.put(3, 5, 'red1'); s.put(6, 4, 'white')
    return s


# --- New run upgrades: 12x12 pickups -----------------------------------------------------
def wingman():
    # A lead ship (white) with two escorts (violet) in formation, all flying right.
    s = Sprite(12, 12)
    frame(s, 'violet0', True)
    s.grid(2, 2, [
        'vv......',
        '.vvV....',
        '..h.....',
        '..hhhhW.',
        '..kkkkW.',
        '..k.....',
        '.vvV....',
        'vv......',
    ], {'v': 'violet', 'V': 'violet1', 'h': 'hull2', 'k': 'hull1', 'W': 'white'})
    return s


def overclock():
    # A speed gauge with its needle pushed into the red: the secondary recharging faster.
    s = Sprite(12, 12)
    frame(s, 'green0', True)
    s.grid(2, 2, [
        '..gggg..',
        '.g..G.r.',
        'gG...Wrr',
        'g....W.g',
        'g...W..g',
        'g..WW..g',
        '.gg..gg.',
        '........',
    ], {'g': 'green', 'G': 'green1', 'r': 'red', 'W': 'white'})
    return s


def anchor():
    # An anchor: your multiplier holds when you go down.
    s = Sprite(12, 12)
    frame(s, 'gold0', True)
    s.grid(2, 2, [
        '...GG...',
        '..g..g..',
        '...gg...',
        '.gggggg.',
        '...gg...',
        'g..gg..g',
        'gg.gg.gg',
        '.gggggg.',
    ], {'g': 'gold', 'G': 'gold1'})
    return s


# --- 7x7 HUD glyphs ----------------------------------------------------------------------
def hud(rows, main, hi):
    s = Sprite(7, 7)
    s.grid(0, 0, rows, {'#': main, '+': hi, 'r': 'red'})
    return s


HUD = {
    'wingman': hud(['##.....', '.##+...', '.......', '..####+', '.......', '.##+...', '##.....'],
                   'violet', 'violet1'),
    'overclock': hud(['.#####.', '#....r#', '#...+.#', '#..+..#', '#.++..#', '.##.##.', '.......'],
                     'green', 'green1'),
    'anchor': hud(['..+++..', '..+.+..', '...#...', '.#####.', '#..#..#', '##.#.##', '.#####.'],
                  'gold', 'gold1'),
}
PICKUPS = {'wingman': wingman(), 'overclock': overclock(), 'anchor': anchor()}


def sheet():
    """8x preview: row 1 existing timed pickups, row 2 new pickups, row 3 new HUD glyphs."""
    scale, cell, pad = 8, 12, 4
    cols = 4
    w = (cols * (cell + pad) + pad) * scale
    h = (3 * (cell + pad) + pad) * scale
    out = Sprite(w, h)
    out.rect(0, 0, w, h, 'sky')
    rows = [
        [existing('multishot'), existing('doublefire'), existing('health')],
        list(PICKUPS.values()),
        list(HUD.values()),
    ]
    for r, items in enumerate(rows):
        for c, spr in enumerate(items):
            ox = (pad + c * (cell + pad) + (cell - spr.w) // 2) * scale
            oy = (pad + r * (cell + pad) + (cell - spr.h) // 2) * scale
            for y in range(spr.h):
                for x in range(spr.w):
                    px = spr.p[y * spr.w + x]
                    if px[3]:
                        for j in range(scale):
                            row = (oy + y * scale + j) * w
                            for i in range(scale):
                                out.p[row + ox + x * scale + i] = px
        # Row 2 and 3, column 4: the three new pickups at true size, as seen in play.
        if r == 1:
            for c, spr in enumerate(items):
                ox = (pad + 3 * (cell + pad)) * scale + c * 20
                oy = (pad + r * (cell + pad)) * scale + 20
                for y in range(spr.h):
                    for x in range(spr.w):
                        if spr.p[y * spr.w + x][3]:
                            for j in range(2):
                                for i in range(2):
                                    out.p[(oy + y * 2 + j) * w + ox + x * 2 + i] = spr.p[y * spr.w + x]
    return out


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for name, spr in PICKUPS.items():
        png(OUT / f'{name}.png', spr.w, spr.h, spr.p)
    for name, spr in HUD.items():
        png(OUT / f'hud-{name}.png', spr.w, spr.h, spr.p)
    s = sheet()
    png(OUT / 'powerups-sheet.png', s.w, s.h, s.p)
    print('wrote', sorted(p.name for p in OUT.iterdir()))
