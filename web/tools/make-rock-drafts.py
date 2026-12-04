"""Generate draft pixel-art PNG sheets of all states for the 8 new C2 rock types.

Zero external dependencies (matches tools/make-assets.py): pure Python RGBA PNG output,
palette-limited crisp pixel art with upper-left lighting and dark #111b27 outlines.

Outputs under web/assets/rocks/drafts/:
  - comet-states.png
  - missile-states.png
  - cluster-states.png
  - iron-states.png
  - mine-states.png
  - magnet-states.png
  - swarm-states.png
  - phase-states.png
  - all-rocks-sheet.png  (master labeled contact sheet for approval)
"""
from pathlib import Path
import math
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / 'assets' / 'rocks' / 'drafts'

PALETTE = {
    'outline': '#111b27',
    'bg': '#0a1226',
    'panel': '#101a33',
    'panel_border': '#25385c',
    'label': '#dae4e1',
    'muted': '#8b999f',
    'rock0': '#263341',
    'rock1': '#3d4d5b',
    'rock2': '#61717e',
    'rock3': '#8b999f',
    'rock4': '#bdc6c5',
    'iron0': '#25313e',
    'iron1': '#3f5162',
    'iron2': '#677c8d',
    'iron3': '#9bb0bd',
    'iron4': '#dae4e1',
    'white': '#f2f1df',
    'cyan0': '#1c4f69',
    'cyan1': '#3388a8',
    'cyan': '#70d9ed',
    'ice': '#c6f3ff',
    'amber0': '#7a3b1e',
    'amber1': '#b86a32',
    'amber': '#efb963',
    'hot': '#ed7659',
    'red0': '#66182a',
    'red': '#e0424f',
    'red1': '#ff8a85',
    'vio0': '#23193b',
    'vio1': '#44326e',
    'vio2': '#6e57a6',
    'vio3': '#a48ee0',
    'vio4': '#d6c9ff',
    'pink': '#ff6ec7',
    'smoke0': '#2b3440',
    'smoke1': '#525f6e',
}


def rgba(color, alpha=255):
    if isinstance(color, tuple):
        return color if len(color) == 4 else (*color, alpha)
    value = PALETTE.get(color, color).lstrip('#')
    return (
        int(value[0:2], 16),
        int(value[2:4], 16),
        int(value[4:6], 16),
        alpha,
    )


def blend(dst, src):
    sa = src[3] / 255.0
    if sa <= 0:
        return dst
    if sa >= 1 or dst[3] == 0:
        return src
    da = dst[3] / 255.0
    oa = sa + da * (1 - sa)
    return (
        int((src[0] * sa + dst[0] * da * (1 - sa)) / oa),
        int((src[1] * sa + dst[1] * da * (1 - sa)) / oa),
        int((src[2] * sa + dst[2] * da * (1 - sa)) / oa),
        int(oa * 255),
    )


class Canvas:
    def __init__(self, w, h, fill=(0, 0, 0, 0)):
        self.w = w
        self.h = h
        self.p = [fill] * (w * h)

    def put(self, x, y, color, alpha=255):
        ix, iy = int(x), int(y)
        if 0 <= ix < self.w and 0 <= iy < self.h:
            c = rgba(color, alpha)
            idx = iy * self.w + ix
            self.p[idx] = c if c[3] == 255 else blend(self.p[idx], c)

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.p[y * self.w + x]
        return (0, 0, 0, 0)

    def rect(self, x, y, w, h, color, alpha=255):
        for j in range(int(y), int(y + h)):
            for i in range(int(x), int(x + w)):
                self.put(i, j, color, alpha)

    def box(self, x, y, w, h, color, alpha=255):
        self.rect(x, y, w, 1, color, alpha)
        self.rect(x, y + h - 1, w, 1, color, alpha)
        self.rect(x, y, 1, h, color, alpha)
        self.rect(x + w - 1, y, 1, h, color, alpha)

    def line(self, x0, y0, x1, y1, color, alpha=255, dash=0):
        x0, y0, x1, y1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        step = 0
        while True:
            if not dash or (step // dash) % 2 == 0:
                self.put(x0, y0, color, alpha)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy
            step += 1

    def circle_outline(self, cx, cy, r, color, alpha=255, dash_mod=0):
        steps = max(16, int(math.tau * r * 2))
        for i in range(steps):
            if dash_mod and (i % (dash_mod * 2)) >= dash_mod:
                continue
            a = i * math.tau / steps
            self.put(round(cx + math.cos(a) * r), round(cy + math.sin(a) * r), color, alpha)

    def blit(self, src, dx, dy, scale=1):
        for y in range(src.h):
            for x in range(src.w):
                c = src.p[y * src.w + x]
                if c[3] == 0:
                    continue
                for sy in range(scale):
                    for sx in range(scale):
                        self.put(dx + x * scale + sx, dy + y * scale + sy, c)

    def outline(self, color='outline'):
        c = rgba(color)
        edges = []
        for y in range(self.h):
            for x in range(self.w):
                if self.p[y * self.w + x][3] > 0:
                    continue
                for ox, oy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
                    nx, ny = x + ox, y + oy
                    if 0 <= nx < self.w and 0 <= ny < self.h and self.p[ny * self.w + nx][3] > 0:
                        edges.append((x, y))
                        break
        for x, y in edges:
            self.p[y * self.w + x] = c


def write_png(path, canvas):
    def chunk(kind, data):
        return (
            struct.pack('>I', len(data))
            + kind
            + data
            + struct.pack('>I', zlib.crc32(kind + data) & 0xFFFFFFFF)
        )

    rows = []
    for y in range(canvas.h):
        row = bytearray([0])
        base = y * canvas.w
        for x in range(canvas.w):
            row.extend(canvas.p[base + x])
        rows.append(bytes(row))
    raw = b''.join(rows)
    data = (
        b'\x89PNG\r\n\x1a\n'
        + chunk(b'IHDR', struct.pack('>IIBBBBB', canvas.w, canvas.h, 8, 6, 0, 0, 0))
        + chunk(b'IDAT', zlib.compress(raw, 9))
        + chunk(b'IEND', b'')
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


# Crisp 3x5 uppercase pixel font for clean labels on approval sheets.
FONT = {
    'A': ['010', '101', '111', '101', '101'],
    'B': ['110', '101', '110', '101', '110'],
    'C': ['011', '100', '100', '100', '011'],
    'D': ['110', '101', '101', '101', '110'],
    'E': ['111', '100', '110', '100', '111'],
    'F': ['111', '100', '110', '100', '100'],
    'G': ['011', '100', '101', '101', '011'],
    'H': ['101', '101', '111', '101', '101'],
    'I': ['111', '010', '010', '010', '111'],
    'J': ['001', '001', '001', '101', '010'],
    'K': ['101', '101', '110', '101', '101'],
    'L': ['100', '100', '100', '100', '111'],
    'M': ['101', '111', '111', '101', '101'],
    'N': ['110', '101', '101', '101', '101'],
    'O': ['010', '101', '101', '101', '010'],
    'P': ['110', '101', '110', '100', '100'],
    'Q': ['010', '101', '101', '111', '011'],
    'R': ['110', '101', '110', '101', '101'],
    'S': ['011', '100', '010', '001', '110'],
    'T': ['111', '010', '010', '010', '010'],
    'U': ['101', '101', '101', '101', '111'],
    'V': ['101', '101', '101', '101', '010'],
    'W': ['101', '101', '111', '111', '101'],
    'X': ['101', '101', '010', '101', '101'],
    'Y': ['101', '101', '010', '010', '010'],
    'Z': ['111', '001', '010', '100', '111'],
    '0': ['111', '101', '101', '101', '111'],
    '1': ['010', '110', '010', '010', '111'],
    '2': ['110', '001', '010', '100', '111'],
    '3': ['110', '001', '010', '001', '110'],
    '4': ['101', '101', '111', '001', '001'],
    '5': ['111', '100', '110', '001', '110'],
    '6': ['011', '100', '111', '101', '111'],
    '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'],
    '9': ['111', '101', '111', '001', '110'],
    '-': ['000', '000', '111', '000', '000'],
    '+': ['000', '010', '111', '010', '000'],
    ':': ['000', '010', '000', '010', '000'],
    '.': ['000', '000', '000', '000', '010'],
    '/': ['001', '001', '010', '100', '100'],
    '(': ['010', '100', '100', '100', '010'],
    ')': ['010', '001', '001', '001', '010'],
    ' ': ['000', '000', '000', '000', '000'],
}


def draw_text(canvas, x, y, text, color='label', scale=2):
    cx = x
    for ch in text.upper():
        glyph = FONT.get(ch, FONT[' '])
        for ry, row in enumerate(glyph):
            for rx, bit in enumerate(row):
                if bit == '1':
                    canvas.rect(cx + rx * scale, y + ry * scale, scale, scale, color)
        cx += 4 * scale


def inside_poly(x, y, poly):
    res = False
    px, py = poly[-1]
    for cx, cy in poly:
        if (py > y) != (cy > y) and x < (cx - px) * (y - py) / (cy - py) + px:
            res = not res
        px, py = cx, cy
    return res


def rotate_sprite(src, angle_rad, size):
    out = Canvas(size, size)
    cx, cy = src.w / 2.0, src.h / 2.0
    oc = size / 2.0
    # Screen Y increases downward: positive angle_rad rotates clockwise (so -pi/4 aims up-left from left).
    ca, sa = math.cos(-angle_rad), math.sin(-angle_rad)
    for y in range(size):
        for x in range(size):
            dx, dy = x + 0.5 - oc, y + 0.5 - oc
            sx = math.floor(dx * ca + dy * sa + cx)
            sy = math.floor(-dx * sa + dy * ca + cy)
            if 0 <= sx < src.w and 0 <= sy < src.h:
                out.p[y * size + x] = src.p[sy * src.w + sx]
    return out


# ===================================================================== 1. COMET
def make_comet_states():
    states = []

    # Warning early (0.8s streak telegraph pointing LEFT along incoming line)
    w1 = Canvas(40, 20)
    w1.line(2, 10, 33, 10, 'cyan0', 180, dash=3)
    w1.line(4, 10, 32, 10, 'cyan', 210, dash=5)
    # Right-edge arrow chevron pointing LEFT (direction of travel)
    for i in range(4):
        w1.rect(34 + i, 10 - i, 1, i * 2 + 1, 'cyan')
    w1.put(35, 10, 'white')
    states.append(('WARN 0.8S', w1))

    # Warning imminent (bright core flare pointing LEFT)
    w2 = Canvas(40, 20)
    w2.rect(0, 9, 34, 3, 'cyan0', 160)
    w2.line(0, 10, 34, 10, 'cyan')
    w2.line(6, 10, 34, 10, 'ice')
    for i in range(5):
        w2.rect(33 + i, 10 - i, 1, i * 2 + 1, 'ice')
    w2.rect(34, 9, 3, 3, 'white')
    states.append(('WARN IMMINENT', w2))

    # 3 flight frames (streaking left, icy head + seamless forked plasma tail)
    for frame in range(3):
        c = Canvas(40, 20)
        cy = 10
        # Outer ice-plasma tail starting inside the rear of the comet core
        tail_len = 26 + (frame % 2) * 3
        for dx in range(1, tail_len):
            t = dx / float(tail_len)
            half = max(1, int((1 - t) * 5.0 + 0.65 * math.sin(dx * 0.7 + frame * 2.1)))
            for dy in range(-half, half + 1):
                if abs(dy) == half and (dx + frame) % 2 == 0:
                    c.put(10 + dx, cy + dy, 'cyan0')
                elif abs(dy) <= max(0, half - 2):
                    c.put(10 + dx, cy + dy, 'ice' if dx < 12 else 'cyan')
                else:
                    c.put(10 + dx, cy + dy, 'cyan1' if dx > 14 else 'cyan')
        # Trailing ice chips
        chips = [(28 + frame * 2, 5), (33 - frame, 15), (24 + frame * 3, 15)]
        for tx, ty in chips:
            c.put(tx, ty, 'ice' if (tx + frame) % 2 == 0 else 'cyan')
        # Comet icy meteor head (teardrop crystal)
        head = Canvas(16, 16)
        for y in range(16):
            for x in range(16):
                nx = (x - 6.5) / 5.5
                ny = (y - 7.5) / 5.0
                r = math.hypot(nx, ny * (1.25 if nx < 0 else 0.95))
                if r <= 0.92:
                    light = (-nx - ny) * 0.5 + (1 - r) * 0.6
                    if r > 0.72 and nx < 0.35:
                        col = 'cyan0'
                    elif light > 0.58:
                        col = 'white'
                    elif light > 0.30:
                        col = 'ice'
                    elif light > 0.0:
                        col = 'cyan'
                    else:
                        col = 'cyan1'
                    head.put(x, y, col)
        # Outline only the leading/outer rim, leaving the rear glowing into the tail
        outline_pts = []
        for y in range(16):
            for x in range(11):
                if head.get(x, y)[3] > 0:
                    continue
                if any(head.get(x + ox, y + oy)[3] > 0 for ox, oy in ((0, -1), (0, 1), (-1, 0), (1, 0))):
                    outline_pts.append((x, y))
        for ox, oy in outline_pts:
            head.put(ox, oy, 'outline')
        c.blit(head, 2, 2)
        states.append((f'FLIGHT F{frame}', c))

    # Shatter burst
    sh = Canvas(40, 20)
    cx, cy = 18, 10
    for ang_deg in range(0, 360, 45):
        a = math.radians(ang_deg)
        for d in range(3, 9):
            px, py = round(cx + math.cos(a) * d), round(cy + math.sin(a) * d)
            sh.put(px, py, 'white' if d < 5 else 'ice' if d < 7 else 'cyan')
    sh.rect(cx - 2, cy - 2, 5, 5, 'white')
    states.append(('SHATTER', sh))
    return states


# ===================================================================== 2. MISSILE
def build_base_missile(flame_mode=0, spent=False):
    # Points LEFT (heading = pi), 24x14
    m = Canvas(24, 14)
    # Swept tail fins (top and bottom at right rear)
    fin_top = [(14, 4), (20, 1), (21, 3), (18, 5)]
    fin_bot = [(14, 10), (20, 13), (21, 11), (18, 9)]
    for y in range(14):
        for x in range(24):
            if inside_poly(x + 0.5, y + 0.5, fin_top):
                m.put(x, y, 'iron1' if spent else 'red')
            elif inside_poly(x + 0.5, y + 0.5, fin_bot):
                m.put(x, y, 'iron0' if spent else 'red0')
    # Cylindrical torpedo fuselage
    for x in range(4, 19):
        for y in range(5, 10):
            if x < 7:
                # Pointed warhead nose
                if (x == 4 and y == 7) or (x == 5 and 6 <= y <= 8) or (x == 6 and 5 <= y <= 9):
                    col = 'iron2' if spent else ('red1' if y < 7 else 'red' if y == 7 else 'red0')
                    m.put(x, y, col)
            else:
                col = (
                    'iron3'
                    if y == 5
                    else 'iron2'
                    if y == 6
                    else 'iron1'
                    if y == 7
                    else 'iron0'
                )
                if not spent and x in (10, 11):
                    col = 'white' if y == 5 else 'red1' if y == 6 else 'red'
                if spent:
                    col = 'rock1' if y < 7 else 'rock0'
                m.put(x, y, col)
    # Nozzle
    m.rect(18, 6, 2, 3, 'rock0')
    m.outline('outline')
    # Exhaust flame
    if flame_mode == 1:
        m.rect(20, 6, 2, 3, 'white')
        m.rect(21, 6, 2, 3, 'amber')
        m.put(23, 7, 'hot')
    elif flame_mode == 2:
        m.rect(20, 6, 1, 3, 'white')
        m.rect(21, 7, 3, 1, 'amber')
        m.put(22, 6, 'hot')
        m.put(22, 8, 'hot')
    elif flame_mode == 3:  # sputter
        m.put(20, 7, 'amber0')
        m.put(21, 6, 'smoke1')
        m.put(22, 7, 'smoke0')
        m.put(23, 8, 'smoke1')
    return m


def make_missile_states():
    states = []

    # Launch warning
    w = Canvas(28, 28)
    w.box(17, 10, 9, 9, 'red')
    w.line(19, 14, 24, 14, 'red1')
    w.line(21, 12, 21, 16, 'red1')
    w.line(6, 14, 16, 14, 'amber', 180, dash=2)
    w.put(21, 14, 'white')
    states.append(('LAUNCH WARN', w))

    # Cruise left f0 & f1
    for i, fm in enumerate((1, 2)):
        c = Canvas(28, 28)
        c.blit(build_base_missile(flame_mode=fm), 2, 7)
        states.append((f'CRUISE F{i}', c))

    # Turning angles (45° up-left, 45° down-left, 90° up)
    base = build_base_missile(flame_mode=1)
    states.append(('TURN UP-L', rotate_sprite(base, -math.pi / 4, 28)))
    states.append(('TURN DN-L', rotate_sprite(base, math.pi / 4, 28)))
    states.append(('TURN UP', rotate_sprite(base, -math.pi / 2, 28)))

    # Burnout sputter & spent
    sp = Canvas(28, 28)
    sp.blit(build_base_missile(flame_mode=3), 2, 7)
    sp.put(24, 12, 'smoke1')
    sp.put(25, 15, 'smoke0')
    states.append(('SPUTTER 3.5S', sp))

    dead = Canvas(28, 28)
    dead.blit(build_base_missile(flame_mode=0, spent=True), 2, 7)
    for sx, sy in ((22, 12), (24, 14), (25, 11), (23, 16)):
        dead.put(sx, sy, 'smoke1')
    states.append(('BURNOUT 4S', dead))
    return states


# ===================================================================== 3. CLUSTER ROCK
# Literally 6 distinct mini-rocks clumped tightly together around a pressurized glowing core,
# so players immediately see the 6 rocky chunks ready to burst outward.
CLUSTER_CHUNKS = [
    # (angle_offset, dist_from_center, radius, crater_dx, crater_dy)
    (0.05, 7.2, 5.4, -1.2, -1.0),
    (1.08, 7.6, 5.1, 0.8, -1.1),
    (2.12, 7.0, 5.5, -1.0, 0.9),
    (3.18, 7.5, 5.0, 1.1, 0.6),
    (4.22, 7.1, 5.4, -0.7, -1.2),
    (5.26, 7.4, 5.2, 0.9, -0.5),
]


def draw_mini_rock_chunk(canvas, cx, cy, rad, rot, crater_off, bright_boost=0.0):
    min_x = max(0, int(cx - rad - 2))
    max_x = min(canvas.w, int(cx + rad + 3))
    min_y = max(0, int(cy - rad - 2))
    max_y = min(canvas.h, int(cy + rad + 3))
    pts = []
    for y in range(min_y, max_y):
        for x in range(min_x, max_x):
            dx = (x + 0.5 - cx) / rad
            dy = (y + 0.5 - cy) / rad
            d = math.hypot(dx, dy)
            ang = math.atan2(dy, dx) - rot
            edge = 0.92 + 0.08 * math.sin(ang * 3 + rad) + 0.06 * math.cos(ang * 5)
            if d > edge:
                continue
            pts.append((x, y, dx, dy, d, edge))
    # Outline each individual chunk first so every boulder reads as a separate piece
    occ = {(x, y) for x, y, *_ in pts}
    for x, y in occ:
        for ox, oy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
            if (x + ox, y + oy) not in occ:
                canvas.put(x + ox, y + oy, 'outline')
    for x, y, dx, dy, d, edge in pts:
        light = (-dx - dy) * 0.42 + math.sqrt(max(0.0, 1.0 - min(1.0, d * d))) * 0.48 + bright_boost
        tone = min(4, max(0, int((light + 0.30) * 3.5)))
        if d > edge - 0.14:
            tone = max(0, tone - 2)
        # Small crater per chunk
        cd = math.hypot((x + 0.5 - cx) - crater_off[0], (y + 0.5 - cy) - crater_off[1])
        if cd < rad * 0.34:
            tone = max(0, tone - 2)
        canvas.put(x, y, f'rock{tone}')


def draw_cluster_rock(rotation=0.0, fracture=False):
    size = 36
    s = Canvas(size, size)
    cx = cy = size / 2.0

    # Glowing pressurized magma/energy core peeking through the gaps between the 6 chunks
    core_r = 10.5 if fracture else 7.8
    for y in range(size):
        for x in range(size):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            if d <= core_r:
                if fracture:
                    col = 'white' if d < 4.5 else 'amber' if d < 7.8 else 'hot'
                else:
                    col = 'white' if d < 2.2 else 'amber' if d < 4.8 else 'hot' if d < 6.8 else 'amber0'
                s.put(x, y, col)

    # Draw 6 distinct mini-rocks clumped around the glowing core (pushed outward on fracture)
    spread = 2.6 if fracture else 0.0
    for idx, (ang0, dist0, rad, cdx, cdy) in enumerate(CLUSTER_CHUNKS):
        a = ang0 + rotation
        dist = dist0 + spread
        rx = cx + math.cos(a) * dist
        ry = cy + math.sin(a) * dist
        draw_mini_rock_chunk(
            s,
            rx,
            ry,
            rad,
            rotation + idx * 0.7,
            (cdx, cdy),
            bright_boost=0.22 if fracture else 0.0,
        )

    # Highlight hot pressure sparks right in the gaps between adjacent chunks
    for idx in range(6):
        a = idx * math.tau / 6 + rotation + 0.55
        gx = round(cx + math.cos(a) * (7.5 if fracture else 5.2))
        gy = round(cy + math.sin(a) * (7.5 if fracture else 5.2))
        s.put(gx, gy, 'white' if fracture else 'amber')

    if fracture:
        s.rect(cx - 2, cy - 2, 5, 5, 'white')
    return s


def make_cluster_states():
    states = []
    for i in range(4):
        states.append((f'INTACT R{i}', draw_cluster_rock(i * math.tau / 12, fracture=False)))
    states.append(('FRACTURE', draw_cluster_rock(0.15, fracture=True)))

    # Ring of 6 distinct mini-rock shards bursting outward with fiery trails
    ring = Canvas(36, 36)
    cx = cy = 18.0
    ring.circle_outline(cx, cy, 4.5, 'amber', 200)
    ring.rect(cx - 1, cy - 1, 3, 3, 'white')
    for k in range(6):
        a = k * math.tau / 6 + 0.25
        # Short fiery launch trail behind each shard
        for t in (6.5, 8.2, 9.8):
            ring.put(round(cx + math.cos(a) * t), round(cy + math.sin(a) * t), 'amber' if t > 8 else 'hot')
        sx = cx + math.cos(a) * 13.0
        sy = cy + math.sin(a) * 13.0
        draw_mini_rock_chunk(ring, sx, sy, 3.3, a, (-0.5, -0.5), bright_boost=0.1)
    states.append(('6 SHARDS', ring))
    return states


# ===================================================================== 4. IRON ROCK
# Heavy, angular iron-ore asteroid reinforced with thick riveted steel armor plates
# and bright metallic sheen. Each hit visibly dents/breaks away plates and cracks open the hull.
def draw_iron_rock(hp=3, rotation=0.0, hit_flash=False):
    size = 36
    s = Canvas(size, size)
    cx = cy = size / 2.0
    r_max = 14.0

    # Chunky irregular faceted rock silhouette (clearly an asteroid, NOT a smooth ball!)
    raw_angles = [0.0, 0.72, 1.48, 2.20, 3.02, 3.85, 4.62, 5.45]
    raw_radii = [0.98, 0.86, 1.00, 0.88, 0.96, 0.84, 0.99, 0.87]
    # Chip away a chunk of silhouette at 2 HP and more at 1 HP!
    if hp == 2:
        raw_radii[1] = 0.70
    elif hp == 1:
        raw_radii[1] = 0.64
        raw_radii[5] = 0.66

    verts = [
        (
            cx + math.cos(a + rotation) * r_max * r,
            cy + math.sin(a + rotation) * r_max * r,
        )
        for a, r in zip(raw_angles, raw_radii)
    ]

    # Fill heavy forged iron-ore body with gleaming beveled metallic facets & armor rim
    for y in range(size):
        for x in range(size):
            if not inside_poly(x + 0.5, y + 0.5, verts):
                continue
            nx = (x + 0.5 - cx) / r_max
            ny = (y + 0.5 - cy) / r_max
            dist = math.hypot(nx, ny)
            lx = nx * math.cos(rotation) + ny * math.sin(rotation)
            ly = -nx * math.sin(rotation) + ny * math.cos(rotation)

            # Broad metallic specular sheen across the upper-left steel face (reads as forged iron!)
            sheen = abs((nx + ny) + 0.48)
            # Thick riveted steel collar belt across the middle of the asteroid
            in_collar = abs(ly) < 0.24
            # At 2 HP, top-right armor shell breaks off; at 1 HP, bottom-left shell also rips off
            plate_stripped = (hp <= 2 and lx > 0.10 and ly < -0.08) or (
                hp <= 1 and lx < -0.10 and ly > 0.08
            )

            if hit_flash:
                col = 'white' if (nx + ny < 0.25 or sheen < 0.24) else 'iron4'
            elif plate_stripped:
                # Exposed dark rough rock beneath broken iron armor
                light = (-nx - ny) * 0.36 + (1 - dist) * 0.35
                tone = min(2, max(0, int((light + 0.22) * 3.0)))
                col = f'rock{tone}'
            else:
                # Heavy hammered steel/iron facet shading
                facet = 0.16 if (lx < 0 and ly < 0) else 0.06 if (lx >= 0 and ly < 0) else -0.06 if (lx < 0 and ly >= 0) else -0.18
                light = (-nx - ny) * 0.46 + facet + (0.18 if dist < 0.72 else -0.16)
                if in_collar:
                    light += 0.14
                # Sharp chrome/iron specular glint streak
                if sheen < 0.14 and nx < 0.22 and ny < 0.22 and dist < 0.78:
                    light += 0.65
                elif sheen < 0.26 and nx < 0.30 and ny < 0.30 and dist < 0.80:
                    light += 0.26
                tone = min(4, max(0, int((light + 0.42) * 3.15)))
                if dist > 0.80:
                    tone = max(0, tone - 1)
                col = f'iron{tone}'
            s.put(x, y, col)

    def to_world(u, v):
        return (
            cx + (u * math.cos(-rotation) + v * math.sin(-rotation)) * r_max,
            cy + (-u * math.sin(-rotation) + v * math.cos(-rotation)) * r_max,
        )

    # Single bold riveted steel collar seams (no waffle grid!)
    for p0, p1 in (((-0.88, -0.24), (0.88, -0.24)), ((-0.88, 0.24), (0.88, 0.24))):
        a, b = to_world(*p0), to_world(*p1)
        for i in range(24):
            t = i / 23.0
            px, py = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            if inside_poly(px, py, verts) and not hit_flash:
                s.put(px, py, 'iron0')

    # 3 chunky forged iron rivets along the steel collar belt + 2 plate bolts
    rivets = [(-0.58, 0.0), (0.0, 0.0), (0.58, 0.0), (-0.32, -0.52), (0.32, 0.52)]
    for u, v in rivets:
        if hp <= 2 and u > 0.10 and v < -0.08:
            continue
        if hp <= 1 and ((u < -0.10 and v > 0.08) or (u == 0.0 and v == 0.0)):
            continue
        rx, ry = to_world(u, v)
        if inside_poly(rx, ry, verts):
            s.rect(round(rx), round(ry), 2, 2, 'outline')
            s.put(round(rx), round(ry), 'white' if hit_flash else 'iron4')

    # Clearly escalating structural cracks for HP=2 and HP=1
    if hp <= 2:
        p0, p1, p2, p3 = (
            to_world(0.72, -0.42),
            to_world(0.28, -0.12),
            to_world(0.02, 0.14),
            to_world(-0.34, 0.30),
        )
        for a, b in ((p0, p1), (p1, p2), (p2, p3)):
            s.line(a[0], a[1], b[0], b[1], 'outline')
            s.line(a[0], a[1] + 1, b[0], b[1] + 1, 'amber')
            s.line(a[0] - 1, a[1], b[0] - 1, b[1], 'outline')

    if hp <= 1:
        # Deep fractured chasms + glowing hot stressed iron core about to break!
        chains = [
            (to_world(-0.78, -0.22), to_world(-0.18, 0.04), to_world(0.18, 0.78)),
            (to_world(-0.18, 0.04), to_world(0.10, -0.78), to_world(0.68, 0.25)),
            (to_world(-0.62, 0.56), to_world(-0.10, 0.12), to_world(0.45, -0.15)),
        ]
        for a, b, c in chains:
            s.line(a[0], a[1], b[0], b[1], 'outline')
            s.line(a[0] + 1, a[1], b[0] + 1, b[1], 'hot')
            s.line(b[0], b[1], c[0], c[1], 'outline')
            s.line(b[0], b[1] + 1, c[0], c[1] + 1, 'amber')
        s.rect(cx - 2, cy - 2, 4, 4, 'hot')
        s.rect(cx - 1, cy - 1, 2, 2, 'white')

    s.outline('outline')

    # Metallic ricochet clang sparks on hit-flash!
    if hit_flash:
        sx, sy = int(cx - 8), int(cy - 6)
        for dx, dy in ((-4, -3), (-5, 0), (-3, 4), (0, -5), (4, -4), (2, 3)):
            s.line(sx, sy, sx + dx, sy + dy, 'amber')
        s.rect(sx - 1, sy - 1, 3, 3, 'white')

    return s


def make_iron_states():
    return [
        ('3 HP ARMOR A', draw_iron_rock(3, 0.0)),
        ('3 HP ARMOR B', draw_iron_rock(3, math.pi / 6)),
        ('2 HP DENTED A', draw_iron_rock(2, 0.0)),
        ('2 HP DENTED B', draw_iron_rock(2, math.pi / 6)),
        ('1 HP SHATTER A', draw_iron_rock(1, 0.0)),
        ('1 HP SHATTER B', draw_iron_rock(1, math.pi / 6)),
        ('CLANG SPARK', draw_iron_rock(2, 0.0, hit_flash=True)),
    ]


# ===================================================================== 5. MINE
def draw_mine(stage=0):
    # stage: 0=idle, 1=pulse-1, 2=pulse-2, 3=imminent
    size = 32
    s = Canvas(size, size)
    cx = cy = size / 2.0

    # Outer detonation warning ring on pulse-2 / imminent
    if stage == 2:
        s.circle_outline(cx, cy, 13.5, 'red', 160, dash_mod=2)
    elif stage == 3:
        s.circle_outline(cx, cy, 14.5, 'hot', 230, dash_mod=1)
        s.circle_outline(cx, cy, 12.5, 'amber', 200, dash_mod=2)

    # 8 naval contact spikes/horns
    spike_tip = ['rock3', 'red', 'hot', 'white'][stage]
    for k in range(8):
        a = k * math.tau / 8
        for d in range(6, 12):
            px = round(cx + math.cos(a) * d)
            py = round(cy + math.sin(a) * d)
            s.put(px, py, spike_tip if d >= 10 else 'iron1')
            if d < 9:
                s.put(round(cx + math.cos(a + 0.14) * d), round(cy + math.sin(a + 0.14) * d), 'iron0')

    # Spherical armored body
    for y in range(size):
        for x in range(size):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            d = math.hypot(dx, dy)
            if d <= 7.2:
                light = (-dx - dy) * 0.08 + (1 - d / 7.2) * 0.5
                col = 'iron2' if light > 0.45 else 'iron1' if light > 0.15 else 'iron0'
                if stage == 3 and d > 5.8:
                    col = 'red'
                s.put(x, y, col)

    # Central beacon eye
    eye_outer = ['red0', 'red', 'hot', 'amber'][stage]
    eye_inner = ['red', 'red1', 'amber', 'white'][stage]
    for y in range(size):
        for x in range(size):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            if d <= 3.6:
                s.put(x, y, eye_inner if d <= (1.6 if stage < 2 else 2.4) else eye_outer)
    if stage >= 1:
        s.put(cx - 1, cy - 1, 'white')

    s.outline('outline')
    return s


def make_mine_states():
    states = [
        ('DRIFT IDLE', draw_mine(0)),
        ('PULSE WARN 1', draw_mine(1)),
        ('PULSE WARN 2', draw_mine(2)),
        ('IMMINENT', draw_mine(3)),
    ]
    # Burst ring of 8 shots
    burst = Canvas(32, 32)
    cx = cy = 16
    burst.circle_outline(cx, cy, 6, 'hot', 200)
    burst.rect(cx - 2, cy - 2, 5, 5, 'amber')
    burst.put(cx, cy, 'white')
    for k in range(8):
        a = k * math.tau / 8
        sx, sy = round(cx + math.cos(a) * 12), round(cy + math.sin(a) * 12)
        shot = Canvas(32, 32)
        shot.rect(sx - 1, sy - 1, 3, 3, 'red')
        shot.put(sx, sy, 'white')
        shot.outline('outline')
        burst.blit(shot, 0, 0)
    states.append(('BURST RING', burst))
    return states


# ===================================================================== 6. MAGNET ROCK
# Iconic U-shaped crimson horseshoe magnet embedded in a dark lodestone rock with
# bright silver pole tips and crackling cyan magnetic arcs — instantly reads as MAGNET!
def draw_magnet_rock(rotation=0.0, pull_phase=-1):
    # pull_phase: -1 idle spin (small tip spark), 0/1 active pulling field waves, -2 calm forces (unpowered)
    size = 38
    s = Canvas(size, size)
    cx = cy = size / 2.0

    # Active pulling magnetic field arcs & inward chevron waves
    if pull_phase >= 0:
        r_outer = 17.2 - pull_phase * 2.4
        r_inner = 13.4 - pull_phase * 1.8
        s.circle_outline(cx, cy, r_outer, 'cyan1', 165, dash_mod=3)
        s.circle_outline(cx, cy, r_inner, 'cyan', 215, dash_mod=2)
        # Inward-pointing magnetic pull waves on 4 sides
        for k in range(4):
            a = k * math.tau / 4
            p0 = (cx + math.cos(a) * (r_outer + 0.5), cy + math.sin(a) * (r_outer + 0.5))
            p1 = (cx + math.cos(a) * (r_inner - 0.5), cy + math.sin(a) * (r_inner - 0.5))
            s.line(p0[0], p0[1], p1[0], p1[1], 'ice', 200)

    body = Canvas(size, size)
    calm = pull_phase == -2

    # First draw dark jagged lodestone rock wedged inside/behind the bend of the U-magnet
    for y in range(size):
        for x in range(size):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            # Local coords where magnet opens to the LEFT (-lx) and curves on the RIGHT (+lx)
            lx = dx * math.cos(rotation) + dy * math.sin(rotation)
            ly = -dx * math.sin(rotation) + dy * math.cos(rotation)

            # Rock chunk clinging around the curved back of the horseshoe (+lx side)
            rock_d = math.hypot((lx - 2.5) / 8.2, ly / 7.8)
            rock_edge = 0.96 + 0.12 * math.sin(math.atan2(ly, lx - 2.5) * 5)
            if rock_d <= rock_edge and lx > -2.5:
                light = (-dx - dy) * 0.05 + (1 - rock_d) * 0.45
                tone = min(2, max(0, int((light + 0.25) * 2.8)))
                body.put(x, y, f'rock{tone}')

    # Now draw the unmistakable U-shaped horseshoe magnet on top!
    # Curved U-bend centered at (lx=1.5, ly=0) with outer radius 10.2, inner radius 5.4,
    # and two straight arms extending left to lx = -10.5 with bright silver tips at lx <= -6.2.
    for y in range(size):
        for x in range(size):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            lx = dx * math.cos(rotation) + dy * math.sin(rotation)
            ly = -dx * math.sin(rotation) + dy * math.cos(rotation)

            in_bend = False
            if lx >= 1.0:
                bd = math.hypot(lx - 1.0, ly)
                in_bend = 4.6 <= bd <= 10.0
            in_arm = -10.2 <= lx < 1.2 and 4.6 <= abs(ly) <= 10.0

            if not (in_bend or in_arm):
                continue

            is_tip = lx <= -5.8
            light = (-dx - dy) * 0.06
            if is_tip:
                # Gleaming silver-white metallic pole tips (or dimmed steel in calm forces)
                if calm:
                    col = 'iron2' if light > 0 else 'iron1'
                else:
                    col = 'white' if light > 0.25 else 'iron4' if light > -0.15 else 'iron3'
                    # Thin dark band separating silver tip from red horseshoe body
                    if lx > -6.6:
                        col = 'iron1'
            else:
                # Bold classic red horseshoe magnet body (darker muted red in calm forces)
                if calm:
                    col = 'red0' if light > -0.1 else 'rock0'
                else:
                    col = 'red1' if light > 0.22 else 'red' if light > -0.25 else 'red0'
            body.put(x, y, col)

    body.outline('outline')
    s.blit(body, 0, 0)

    # Crackling cyan electric-magnetic arcs leaping between the two silver pole tips!
    if not calm:
        def to_world(u, v):
            return (
                cx + u * math.cos(-rotation) + v * math.sin(-rotation),
                cy - u * math.sin(-rotation) + v * math.cos(-rotation),
            )

        jitter = 1.6 if pull_phase == 1 else -1.6
        arc_pts = [
            to_world(-9.2, -6.5),
            to_world(-11.2 + (0 if pull_phase < 0 else -1.5), -2.5),
            to_world(-10.2 + jitter, 0.0),
            to_world(-11.2 + (0 if pull_phase < 0 else -1.5), 2.5),
            to_world(-9.2, 6.5),
        ]
        for a, b in zip(arc_pts, arc_pts[1:]):
            s.line(a[0], a[1], b[0], b[1], 'cyan')
        # Bright spark pixels at tip gap
        mid = arc_pts[2]
        s.put(mid[0], mid[1], 'white')
        if pull_phase >= 0:
            # Second inner electric arc when actively pulling
            arc2 = [to_world(-8.0, -4.5), to_world(-8.8 - jitter * 0.7, 0.0), to_world(-8.0, 4.5)]
            for a, b in zip(arc2, arc2[1:]):
                s.line(a[0], a[1], b[0], b[1], 'ice')

    return s


def make_magnet_states():
    return [
        ('SPIN R0', draw_magnet_rock(0.0, -1)),
        ('SPIN R1', draw_magnet_rock(math.pi / 4, -1)),
        ('SPIN R2', draw_magnet_rock(math.pi / 2, -1)),
        ('PULL FIELD A', draw_magnet_rock(0.0, 0)),
        ('PULL FIELD B', draw_magnet_rock(0.0, 1)),
        ('CALM FORCES', draw_magnet_rock(0.0, -2)),
    ]


# ===================================================================== 7. SWARM (Endless-only)
def draw_drone(bank=0, pulse=0):
    # Tiny sharp chevron micro-drone (14x12), flying left
    d = Canvas(14, 12)
    # Forward-swept twin wing blades + central pod
    poly = [(1, 6), (6, 2), (11, 2), (9, 5), (12, 6), (9, 7), (11, 10), (6, 10)]
    if bank == -1:  # banking up
        poly = [(1, 5), (6, 1), (11, 2), (9, 5), (12, 6), (9, 7), (10, 9), (6, 9)]
    elif bank == 1:  # banking down
        poly = [(1, 7), (6, 3), (10, 3), (9, 5), (12, 6), (9, 7), (11, 11), (6, 11)]
    for y in range(12):
        for x in range(14):
            if inside_poly(x + 0.5, y + 0.5, poly):
                col = 'vio3' if y < 5 else 'vio2' if y < 7 else 'vio1'
                d.put(x, y, col)
    # Glowing sensor eye near nose
    d.rect(3, 5, 2, 2, 'pink' if pulse == 0 else 'amber')
    d.put(3, 5, 'white')
    d.outline('outline')
    # Tiny ion thruster dot
    d.put(12, 6, 'cyan' if pulse == 0 else 'ice')
    if pulse == 1:
        d.put(13, 6, 'cyan0')
    return d


def make_swarm_states():
    states = [
        ('DRONE F0', draw_drone(0, 0)),
        ('DRONE F1', draw_drone(0, 1)),
        ('BANK UP', draw_drone(-1, 0)),
        ('BANK DOWN', draw_drone(1, 1)),
    ]

    # Formation previews (54x34) with crisp spacing
    line_f = Canvas(54, 34)
    for i in range(4):
        line_f.blit(draw_drone(0, i % 2), 1 + i * 13, 11)
    states.append(('FORM: LINE', line_f))

    v_f = Canvas(54, 34)
    # Classic open V-wedge pointing LEFT
    v_coords = [(2, 11), (13, 6), (13, 16), (24, 1), (24, 21), (36, 1), (36, 21)]
    for idx, (vx, vy) in enumerate(v_coords[:5]):
        b = -1 if vy < 11 else 1 if vy > 11 else 0
        v_f.blit(draw_drone(b, idx % 2), vx + 6, vy)
    states.append(('FORM: V', v_f))

    wave_f = Canvas(54, 34)
    for i in range(4):
        wy = int(round(11 + 8 * math.sin(i * 1.45)))
        b = -1 if math.cos(i * 1.45) < -0.2 else 1 if math.cos(i * 1.45) > 0.2 else 0
        wave_f.blit(draw_drone(b, i % 2), 1 + i * 13, wy)
    states.append(('FORM: WAVE', wave_f))
    return states


# ===================================================================== 8. PHASE ROCK (Endless-only)
def draw_phase_rock(mode='solid', rotation=0.0):
    # mode: 'solid', 'phase_out', 'ghost', 'phase_in'
    size = 32
    s = Canvas(size, size)
    cx = cy = size / 2.0
    r_max = 12.2
    # Sharp hexagonal crystal prism silhouette
    verts = []
    for i in range(6):
        a = i * math.tau / 6 + rotation
        rad = r_max * (1.02 if i % 2 == 0 else 0.86)
        verts.append((cx + math.cos(a) * rad, cy + math.sin(a) * rad))

    if mode == 'phase_in':
        # Warning ring contracting inward before becoming solid
        s.circle_outline(cx, cy, 14.5, 'vio3', 200, dash_mod=2)

    body = Canvas(size, size)
    for y in range(size):
        for x in range(size):
            if not inside_poly(x + 0.5, y + 0.5, verts):
                continue
            nx = (x + 0.5 - cx) / r_max
            ny = (y + 0.5 - cy) / r_max
            dist = math.hypot(nx, ny)
            ang = math.atan2(ny, nx) - rotation

            if mode == 'solid':
                # Sharp crystalline facets + bright inner diamond core
                if dist < 0.34:
                    col = 'white' if nx + ny < 0 else 'ice'
                else:
                    facet = int(((ang + math.pi) / math.tau) * 6) % 6
                    light = (-nx - ny) * 0.48 + (0.18 if facet in (2, 3) else -0.1)
                    tone = min(4, max(0, int((light + 0.45) * 3.2)))
                    col = f'vio{tone}'
                body.put(x, y, col)

            elif mode == 'phase_out':
                # Glitchy scanline-dithered transition out of solid
                if (y % 2 == 0) and ((x + y) % 3 != 0):
                    col = 'cyan' if dist < 0.4 else 'vio2' if nx + ny < 0 else 'vio1'
                    body.put(x, y, col, 190)
                elif dist > 0.72:
                    body.put(x, y, 'vio3', 210)

            elif mode == 'ghost':
                # Hollow, ethereal intangible shell — unmistakable even in monochrome!
                if dist > 0.76:
                    if (x + y) % 2 == 0:
                        body.put(x, y, 'cyan', 165)
                elif dist < 0.22:
                    if (x + y) % 2 == 0:
                        body.put(x, y, 'vio3', 135)

            elif mode == 'phase_in':
                # Solidifying core + crisp brightening outline (telegraph!)
                if dist < 0.42:
                    body.put(x, y, 'white' if dist < 0.22 else 'vio4', 240)
                elif dist > 0.74:
                    body.put(x, y, 'ice' if (x + y) % 2 == 0 else 'vio3', 235)
                elif (x + y) % 2 == 0:
                    body.put(x, y, 'vio2', 150)

    if mode == 'solid':
        body.outline('outline')
    elif mode in ('phase_out', 'phase_in'):
        body.outline('vio0')
    s.blit(body, 0, 0)
    return s


def make_phase_states():
    return [
        ('SOLID R0', draw_phase_rock('solid', 0.0)),
        ('SOLID R1', draw_phase_rock('solid', math.pi / 6)),
        ('PHASE OUT', draw_phase_rock('phase_out', 0.0)),
        ('GHOST R0', draw_phase_rock('ghost', 0.0)),
        ('GHOST R1', draw_phase_rock('ghost', math.pi / 6)),
        ('PHASE IN WARN', draw_phase_rock('phase_in', 0.0)),
    ]


# ===================================================================== SHEET RENDERING
def render_rock_sheet(title, subtitle, states, scale=4):
    max_w = max(s.w for _, s in states)
    max_h = max(s.h for _, s in states)
    cell_w = max(144, max_w * scale + 44)
    cell_h = max_h * scale + 68
    pad = 16
    header_h = 54
    total_w = pad * 2 + len(states) * cell_w + (len(states) - 1) * 10
    total_h = header_h + cell_h + pad
    img = Canvas(total_w, total_h, rgba('bg'))

    draw_text(img, pad, 12, title, 'amber', scale=3)
    draw_text(img, pad, 34, subtitle, 'muted', scale=2)

    for idx, (label, spr) in enumerate(states):
        x0 = pad + idx * (cell_w + 10)
        y0 = header_h
        img.rect(x0, y0, cell_w, cell_h, 'panel')
        img.box(x0, y0, cell_w, cell_h, 'panel_border')
        # Draw sprite centered at `scale`x with generous top clearance
        sw, sh = spr.w * scale, spr.h * scale
        sx = x0 + (cell_w - sw) // 2
        sy = y0 + 24 + (max_h * scale - sh) // 2
        img.blit(spr, sx, sy, scale=scale)
        # Draw native 1x preview in top-right corner of cell (clear of zoomed sprite)
        img.blit(spr, x0 + cell_w - spr.w - 6, y0 + 5, scale=1)
        # Label centered at bottom of cell
        lw = len(label) * 8 - 2
        lx = x0 + max(4, (cell_w - lw) // 2)
        draw_text(img, lx, y0 + cell_h - 18, label, 'label', scale=2)
    return img


def render_master_sheet(groups):
    # Stack all 8 rock rows into one master contact sheet
    scale = 3
    row_pad = 12
    outer = 20
    section_h = 34
    row_imgs = []
    for section_title, rocks in groups:
        section_rows = []
        for title, subtitle, states in rocks:
            row_imgs_item = render_rock_sheet(title, subtitle, states, scale=scale)
            section_rows.append(row_imgs_item)
        row_imgs.append((section_title, section_rows))

    max_w = max(r.w for _, rows in row_imgs for r in rows)
    total_w = max_w + outer * 2
    total_h = outer + 44
    for _, rows in row_imgs:
        total_h += section_h + sum(r.h + row_pad for r in rows) + 8
    total_h += outer

    sheet = Canvas(total_w, total_h, rgba('bg'))
    draw_text(sheet, outer, outer, 'C2 NEW ROCKS - ALL STATES APPROVAL SHEET (3X + 1X CORNER)', 'white', scale=3)
    y = outer + 40
    for section_title, rows in row_imgs:
        sheet.rect(outer, y, total_w - outer * 2, 24, 'panel_border')
        draw_text(sheet, outer + 10, y + 7, section_title, 'cyan', scale=2)
        y += section_h
        for row in rows:
            sheet.blit(row, outer, y, scale=1)
            y += row.h + row_pad
        y += 8
    return sheet


def main():
    campaign2 = [
        ('comet', '1. COMET', 'CAMPAIGN 2 / P1 REGION 1 (W1-5) - 1 HP - STREAK WARN + FAST', make_comet_states()),
        ('missile', '2. MISSILE', 'CAMPAIGN 2 / P1 REGION 2 (W6-10) - 1 HP - HOMING + 4S BURNOUT', make_missile_states()),
        ('cluster', '3. CLUSTER ROCK', 'CAMPAIGN 2 / P1 REGION 3 (W11-15) - 1 HP - BURSTS INTO 6 SHARDS', make_cluster_states()),
        ('iron', '4. IRON ROCK', 'CAMPAIGN 2 / P1 REGION 4 (W16-20) - 3 HP - CRACKS PER HIT / BEAM 1-HITS', make_iron_states()),
        ('mine', '5. MINE', 'CAMPAIGN 2 / P1 REGION 5 (W21-25) - 1 HP - PULSES THEN BURSTS RING', make_mine_states()),
        ('magnet', '6. MAGNET ROCK', 'CAMPAIGN 2 / P1 REGION 6 (W26-30) - 1 HP - PULLS SHIP (OFF IN CALM)', make_magnet_states()),
    ]
    endless_only = [
        ('swarm', '7. SWARM', 'ENDLESS ONLY / P2+ - 5-8 TINY DRONES IN LINE / V / WAVE FORMATIONS', make_swarm_states()),
        ('phase', '8. PHASE ROCK', 'ENDLESS ONLY / P2+ - BLINKS SOLID / GHOST WITH TELEGRAPH', make_phase_states()),
    ]

    for slug, title, subtitle, states in campaign2 + endless_only:
        sheet = render_rock_sheet(title, subtitle, states, scale=4)
        out = OUT_DIR / f'{slug}-states.png'
        write_png(out, sheet)
        print(f'wrote {out.relative_to(ROOT)} ({sheet.w}x{sheet.h})')

    master = render_master_sheet([
        ('CAMPAIGN 2 / PRESTIGE 1 ROCKS (6)', [(t, sub, st) for _, t, sub, st in campaign2]),
        ('ENDLESS ONLY / PRESTIGE 2+ ROCKS (2)', [(t, sub, st) for _, t, sub, st in endless_only]),
    ])
    master_out = OUT_DIR / 'all-rocks-sheet.png'
    write_png(master_out, master)
    print(f'wrote {master_out.relative_to(ROOT)} ({master.w}x{master.h})')


if __name__ == '__main__':
    main()
