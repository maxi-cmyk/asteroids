#!/usr/bin/env python3
"""Generate web/assets/vfx.png and web/assets/vfx.json — original 16-bit pixel-art VFX
sprite animations tailored for the 480x270 canvas (zero external dependencies)."""
import json
import math
import pathlib
import struct
import zlib

OUT_DIR = pathlib.Path(__file__).resolve().parent.parent / "assets"


def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v


def h2(a, b, seed=0):
    """Deterministic 0..1 hash."""
    x = math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453123
    return x - math.floor(x)


class Canvas:
    def __init__(self, w, h):
        self.w = w
        self.h = h
        self.buf = bytearray(w * h * 4)

    def put(self, x, y, rgba):
        ix, iy = int(round(x)), int(round(y))
        if ix < 0 or iy < 0 or ix >= self.w or iy >= self.h:
            return
        r, g, b, a = rgba
        if a <= 0:
            return
        idx = (iy * self.w + ix) * 4
        if a >= 255 or self.buf[idx + 3] == 0:
            self.buf[idx : idx + 4] = bytes((r, g, b, a))
        else:
            # Alpha-over blend for subtle pixel glow rims.
            sa = a / 255.0
            da = self.buf[idx + 3] / 255.0
            oa = sa + da * (1.0 - sa)
            if oa <= 0:
                return
            self.buf[idx] = int((r * sa + self.buf[idx] * da * (1.0 - sa)) / oa)
            self.buf[idx + 1] = int((g * sa + self.buf[idx + 1] * da * (1.0 - sa)) / oa)
            self.buf[idx + 2] = int((b * sa + self.buf[idx + 2] * da * (1.0 - sa)) / oa)
            self.buf[idx + 3] = int(min(255, oa * 255))

    def disc(self, cx, cy, r, rgba, ragged=0.0, seed=1):
        if r <= 0:
            return
        ir = int(math.ceil(r + ragged)) + 1
        for dy in range(-ir, ir + 1):
            for dx in range(-ir, ir + 1):
                d = math.hypot(dx, dy)
                jit = (h2(dx, dy, seed) - 0.5) * 2.0 * ragged if ragged > 0 else 0.0
                if d <= r + jit:
                    self.put(cx + dx, cy + dy, rgba)

    def ring(self, cx, cy, r, thickness, rgba, gap_mod=0, gap_phase=0):
        if r <= 0:
            return
        outer = r + thickness * 0.5
        inner = max(0.0, r - thickness * 0.5)
        ir = int(math.ceil(outer)) + 1
        for dy in range(-ir, ir + 1):
            for dx in range(-ir, ir + 1):
                d = math.hypot(dx, dy)
                if inner <= d <= outer:
                    if gap_mod > 0:
                        ang = (math.atan2(dy, dx) + math.pi) / (2 * math.pi)
                        slot = int(ang * gap_mod + gap_phase) % 2
                        if slot == 1:
                            continue
                    self.put(cx + dx, cy + dy, rgba)

    def line(self, x0, y0, x1, y1, rgba):
        steps = max(1, int(math.ceil(max(abs(x1 - x0), abs(y1 - y0)))))
        for i in range(steps + 1):
            t = i / steps
            self.put(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rgba)

    def star(self, cx, cy, rx, ry, rgba):
        for d in range(-int(rx), int(rx) + 1):
            self.put(cx + d, cy, rgba)
        for d in range(-int(ry), int(ry) + 1):
            self.put(cx, cy + d, rgba)

    def blit(self, src, ox, oy):
        for y in range(src.h):
            dy = oy + y
            if dy < 0 or dy >= self.h:
                continue
            s0 = y * src.w * 4
            d0 = (dy * self.w + ox) * 4
            self.buf[d0 : d0 + src.w * 4] = src.buf[s0 : s0 + src.w * 4]


# Shared 16-bit space palette (matches game HUD / sprites)
WHITE = (255, 252, 240, 255)
CREAM = (255, 236, 178, 255)
AMBER = (255, 183, 77, 255)
ORANGE = (238, 108, 56, 255)
RED = (182, 48, 66, 255)
SMOKE_LT = (104, 74, 122, 220)
SMOKE_DK = (54, 34, 76, 180)

CYAN_W = (224, 252, 255, 255)
CYAN = (107, 229, 255, 255)
CYAN_MID = (48, 162, 212, 235)
CYAN_DK = (24, 88, 138, 175)

MAG_W = (255, 224, 246, 255)
MAG = (255, 92, 168, 255)
VIOLET = (154, 102, 255, 240)
VIOLET_DK = (76, 40, 146, 190)

GOLD_W = (255, 250, 216, 255)
GOLD = (255, 211, 107, 255)
GOLD_DK = (198, 124, 36, 210)


def draw_explosion_frame(size, frame, total, seed, palette="fire"):
    """Layered 16-bit explosion: flash star -> fireball puffs -> embers -> dissipating smoke."""
    c = Canvas(size, size)
    cx = cy = (size - 1) / 2.0
    t = frame / max(1, total - 1)
    max_r = size * 0.42

    if palette == "plasma":
        core, mid, hot, rim, smk1, smk2 = WHITE, CYAN_W, MAG, VIOLET, VIOLET_DK, SMOKE_DK
    else:
        core, mid, hot, rim, smk1, smk2 = WHITE, CREAM, AMBER, ORANGE, SMOKE_LT, SMOKE_DK

    # 1. Early expanding shockwave ring (frames 0..3)
    if t < 0.55:
        rt = t / 0.55
        ring_r = max_r * (0.28 + 0.72 * rt)
        col = mid if rt < 0.4 else (hot[0], hot[1], hot[2], int(220 * (1 - rt)))
        c.ring(cx, cy, ring_r, 1.1 if rt < 0.5 else 0.9, col)

    # 2. Puffy multi-lobe fireball & cooling smoke
    lobes = 6 if size >= 28 else 5
    for i in range(lobes):
        ang = (i / lobes) * math.tau + h2(i, seed, 3) * 0.7
        dist = max_r * (0.12 + 0.46 * (t ** 0.75)) * (0.75 + 0.45 * h2(i, seed, 5))
        lx = cx + math.cos(ang) * dist
        ly = cy + math.sin(ang) * dist
        # Puffs grow then shrink
        env = math.sin(min(1.0, t * 1.15) * math.pi)
        r = max_r * (0.34 if size >= 28 else 0.36) * (0.35 + 0.75 * env)
        if t < 0.30:
            c.disc(lx, ly, r, rim, ragged=0.6, seed=seed + i * 7)
            c.disc(lx, ly, r * 0.72, hot, ragged=0.4, seed=seed + i * 11)
        elif t < 0.62:
            c.disc(lx, ly, r, smk1, ragged=0.7, seed=seed + i * 7)
            c.disc(lx, ly, r * 0.68, rim, ragged=0.5, seed=seed + i * 11)
            if t < 0.48:
                c.disc(lx, ly, r * 0.42, hot, ragged=0.3, seed=seed + i * 13)
        else:
            fade = max(0.0, 1.0 - (t - 0.62) / 0.38)
            if fade > 0.15:
                s_col = (smk2[0], smk2[1], smk2[2], int(smk2[3] * fade))
                c.disc(lx, ly, r * (0.55 + 0.35 * fade), s_col, ragged=0.7, seed=seed + i * 7)

    # 3. Bright center core flash (frames 0..2)
    if t < 0.38:
        core_r = max_r * (0.52 * (1.0 - t / 0.38))
        c.disc(cx, cy, core_r, mid, ragged=0.3, seed=seed + 99)
        if t < 0.20:
            c.disc(cx, cy, core_r * 0.65, core)
            c.star(cx, cy, max_r * 0.75, max_r * 0.75, core)

    # 4. Flying pixel embers / sparks
    sparks = 10 if size >= 28 else 7
    for i in range(sparks):
        ang = (i / sparks) * math.tau + h2(i, seed, 19) * 0.5
        speed = 0.45 + 0.65 * h2(i, seed, 23)
        dist = max_r * (0.2 + 0.95 * (t ** 0.7) * speed)
        sx = cx + math.cos(ang) * dist
        sy = cy + math.sin(ang) * dist
        if t < 0.85:
            col = core if t < 0.25 else (hot if t < 0.55 else rim)
            c.put(sx, sy, col)
            if t < 0.45 and size >= 28:
                c.put(sx - math.cos(ang), sy - math.sin(ang), rim)

    return c


def draw_ship_death_frame(size, frame, total):
    """High-impact cyan+amber plasma ship destruction (10 frames, 48x48)."""
    c = Canvas(size, size)
    cx = cy = (size - 1) / 2.0
    t = frame / max(1, total - 1)
    max_r = size * 0.46

    # Outer cyan plasma shockwave
    if t < 0.75:
        rt = t / 0.75
        ring_r = max_r * (0.18 + 0.82 * (1 - (1 - rt) ** 2))
        alpha = int(255 * (1 - rt * 0.75))
        c.ring(cx, cy, ring_r, 1.8 if rt < 0.35 else 1.1, (CYAN[0], CYAN[1], CYAN[2], alpha))
        if rt < 0.5:
            c.ring(cx, cy, ring_r * 0.68, 1.2, (WHITE[0], WHITE[1], WHITE[2], int(230 * (1 - rt * 2))))

    # Inner fireball clouds
    base = draw_explosion_frame(size, min(frame, total - 1), total, seed=41, palette="fire")
    c.blit(base, 0, 0)

    # Early cross flare & cyan lightning shards
    if t < 0.35:
        fl = max_r * (1.0 - t / 0.35)
        c.star(cx, cy, fl, fl, WHITE)
        for i in range(4):
            a = i * (math.pi / 2) + math.pi / 4
            c.line(
                cx + math.cos(a) * 3,
                cy + math.sin(a) * 3,
                cx + math.cos(a) * fl * 0.72,
                cy + math.sin(a) * fl * 0.72,
                CYAN_W,
            )

    # Hull debris streaks radiating outward
    for i in range(12):
        ang = (i / 12) * math.tau + 0.17
        spd = 0.55 + 0.45 * h2(i, 7, 13)
        dist = max_r * (0.15 + 0.92 * (t ** 0.65) * spd)
        if t < 0.88:
            col = WHITE if t < 0.25 else (CYAN if i % 2 == 0 else AMBER)
            x1 = cx + math.cos(ang) * dist
            y1 = cy + math.sin(ang) * dist
            c.put(x1, y1, col)
            if t < 0.55:
                c.put(x1 - math.cos(ang) * 1.4, y1 - math.sin(ang) * 1.4, ORANGE if i % 2 else CYAN_MID)
    return c


def draw_hit_spark_frame(size, frame, total):
    """Snappy 6-frame bullet impact spark (16x16)."""
    c = Canvas(size, size)
    cx = cy = (size - 1) / 2.0
    t = frame / max(1, total - 1)
    if frame == 0:
        c.disc(cx, cy, 2.6, WHITE)
        c.star(cx, cy, 5, 5, GOLD)
    elif frame == 1:
        c.disc(cx, cy, 1.8, WHITE)
        c.star(cx, cy, 6, 6, WHITE)
        for dx, dy in [(-3, -3), (3, -3), (-3, 3), (3, 3)]:
            c.put(cx + dx, cy + dy, GOLD)
    else:
        spread = 2.5 + t * 5.2
        col = GOLD if frame < 4 else ORANGE
        for i in range(6):
            ang = i * (math.tau / 6) + 0.35
            sx = cx + math.cos(ang) * spread
            sy = cy + math.sin(ang) * spread
            c.put(sx, sy, WHITE if frame == 2 and i % 2 == 0 else col)
            if frame <= 3:
                c.put(sx - math.cos(ang), sy - math.sin(ang), ORANGE)
    return c


def draw_ricochet_frame(size, frame, total):
    """Metallic cyan-white deflection flash + angled sparks for Iron rock clang (20x20)."""
    c = Canvas(size, size)
    cx = cy = (size - 1) / 2.0
    t = frame / max(1, total - 1)
    if frame <= 2:
        # Sharp diagonal slash + white core
        r = 3.5 + frame * 2.0
        c.line(cx - r * 0.6, cy - r * 0.8, cx + r * 0.6, cy + r * 0.8, CYAN_W if frame < 2 else CYAN)
        c.line(cx - r * 0.8, cy + r * 0.5, cx + r * 0.8, cy - r * 0.5, CYAN)
        if frame == 0:
            c.disc(cx, cy, 2.5, WHITE)
    # Deflected metallic sparks
    for i in range(7):
        ang = -0.9 + (i / 6.0) * 1.8 + (0.2 if i % 2 else -0.1)
        dist = 2.2 + t * 7.2 * (0.7 + 0.4 * h2(i, 3, 1))
        sx = cx + math.cos(ang) * dist
        sy = cy + math.sin(ang) * dist
        col = WHITE if frame < 2 else (CYAN_W if frame < 4 else CYAN_MID)
        c.put(sx, sy, col)
    return c


def draw_shield_loop_frame(size, frame, total, amber=False):
    """Animated 16-bit holographic force-field ring with rotating glint arcs (36x36)."""
    c = Canvas(size, size)
    cx = cy = (size - 1) / 2.0
    r = 15.0
    hi = GOLD_W if amber else CYAN_W
    main = GOLD if amber else CYAN
    dim = GOLD_DK if amber else CYAN_DK

    # Subtle outer & inner rim
    c.ring(cx, cy, r, 1.0, (dim[0], dim[1], dim[2], 145))
    # Segmented main ring
    c.ring(cx, cy, r, 1.0, (main[0], main[1], main[2], 215), gap_mod=12, gap_phase=frame * 0.25)

    # Two opposite travelling specular highlight arcs
    phase = (frame / total) * math.tau
    for base_ang in (phase, phase + math.pi):
        for step in range(-4, 5):
            a = base_ang + step * 0.09
            col = hi if abs(step) <= 1 else main
            c.put(cx + math.cos(a) * r, cy + math.sin(a) * r, col)
            if abs(step) <= 1:
                c.put(cx + math.cos(a) * (r - 1), cy + math.sin(a) * (r - 1), main)

    # Subtle pulsing inner hex-accent ticks
    pulse_r = r - 2.0
    for i in range(6):
        a = (i / 6.0) * math.tau + phase * 0.5
        c.put(cx + math.cos(a) * pulse_r, cy + math.sin(a) * pulse_r, (main[0], main[1], main[2], 160))
    return c


def draw_shield_block_frame(size, frame, total):
    """Crisp 8-frame shield absorb burst + shattering energy shards (36x36)."""
    c = Canvas(size, size)
    cx = cy = (size - 1) / 2.0
    t = frame / max(1, total - 1)
    r = 14.0 + t * 5.0
    alpha = int(255 * (1 - t * 0.85))
    if frame < 3:
        c.ring(cx, cy, r, 2.0 - frame * 0.4, (WHITE[0], WHITE[1], WHITE[2], alpha))
    c.ring(cx, cy, r, 1.2, (CYAN[0], CYAN[1], CYAN[2], alpha), gap_mod=8 if frame >= 3 else 0, gap_phase=frame)
    # Outward shield shards
    for i in range(10):
        ang = (i / 10.0) * math.tau + 0.2
        dist = 13.0 + t * 8.0 * (0.7 + 0.4 * h2(i, 11, 2))
        sx = cx + math.cos(ang) * dist
        sy = cy + math.sin(ang) * dist
        col = WHITE if frame < 2 else (CYAN_W if frame < 5 else CYAN_MID)
        c.put(sx, sy, col)
        if frame < 5:
            c.put(sx + math.cos(ang), sy + math.sin(ang), CYAN_DK)
    return c


def draw_warp_in_frame(size, frame, total):
    """Sci-fi warp-in beam collapsing into a horizontal flash + pixel ring (36x36)."""
    c = Canvas(size, size)
    cx = cy = (size - 1) / 2.0
    t = frame / max(1, total - 1)

    if frame <= 3:
        # Vertical beam narrows & intensifies
        half_w = max(1, int(round(5 * (1 - frame / 4.0))))
        half_h = int(round(size * 0.46))
        for dy in range(-half_h, half_h + 1):
            for dx in range(-half_w, half_w + 1):
                col = WHITE if abs(dx) <= max(0, half_w - 2) else CYAN
                c.put(cx + dx, cy + dy, col)
    if 2 <= frame <= 5:
        # Horizontal flash bar
        hw = int(round((size * 0.45) * (1 - abs(frame - 3.5) / 3.0)))
        for dx in range(-hw, hw + 1):
            c.put(cx + dx, cy, WHITE if abs(dx) < hw * 0.6 else CYAN)
            if abs(dx) < hw * 0.45:
                c.put(cx + dx, cy - 1, CYAN_W)
                c.put(cx + dx, cy + 1, CYAN_W)
    # Expanding arrival ring + rising particles
    if frame >= 2:
        rt = (frame - 2) / max(1, total - 3)
        c.ring(cx, cy, 4 + rt * 12, 1.1, (CYAN[0], CYAN[1], CYAN[2], int(240 * (1 - rt * 0.85))))
        for i in range(8):
            ang = (i / 8.0) * math.tau
            px = cx + math.cos(ang) * (5 + rt * 11)
            py = cy + math.sin(ang) * (5 + rt * 11) - rt * 3
            c.put(px, py, WHITE if rt < 0.4 else CYAN_W)
    return c


def draw_collect_burst_frame(size, frame, total):
    """Sparkling golden-cyan pickup collect burst (32x32, 7 frames)."""
    c = Canvas(size, size)
    cx = cy = (size - 1) / 2.0
    t = frame / max(1, total - 1)
    if frame <= 2:
        c.star(cx, cy, 7 - frame * 2, 7 - frame * 2, WHITE)
        c.disc(cx, cy, 2.2 - frame * 0.6, GOLD_W)
    c.ring(cx, cy, 3 + t * 11, 1.0, (GOLD[0], GOLD[1], GOLD[2], int(235 * (1 - t))))
    for i in range(8):
        ang = (i / 8.0) * math.tau + t * 0.5
        dist = 3.5 + t * 11.5
        sx = cx + math.cos(ang) * dist
        sy = cy + math.sin(ang) * dist
        col = WHITE if (frame + i) % 3 == 0 else (GOLD if i % 2 == 0 else CYAN_W)
        c.put(sx, sy, col)
        if frame < 4 and i % 2 == 0:
            c.star(sx, sy, 1, 1, col)
    return c


def draw_emp_frame(size, frame, total):
    """Electric cyan-white double shockwave with crackling lightning arcs (44x44, 8 frames)."""
    c = Canvas(size, size)
    cx = cy = (size - 1) / 2.0
    t = frame / max(1, total - 1)
    max_r = size * 0.46
    r1 = max_r * (0.20 + 0.80 * (1 - (1 - t) ** 2))
    r2 = max_r * (0.10 + 0.68 * t)
    a1 = int(255 * (1 - t * 0.8))
    c.ring(cx, cy, r1, 1.6 if t < 0.4 else 1.0, (CYAN[0], CYAN[1], CYAN[2], a1))
    if t < 0.7:
        c.ring(cx, cy, r2, 1.1, (WHITE[0], WHITE[1], WHITE[2], int(220 * (1 - t / 0.7))))
    # Jagged electric arcs around the outer ring
    if frame < total - 1:
        for i in range(8):
            a = (i / 8.0) * math.tau + frame * 0.35
            x0 = cx + math.cos(a) * (r1 * 0.72)
            y0 = cy + math.sin(a) * (r1 * 0.72)
            am = a + (0.18 if (i + frame) % 2 == 0 else -0.18)
            xm = cx + math.cos(am) * (r1 * 0.90)
            ym = cy + math.sin(am) * (r1 * 0.90)
            x1 = cx + math.cos(a) * (r1 * 1.04)
            y1 = cy + math.sin(a) * (r1 * 1.04)
            col = WHITE if frame < 3 else CYAN_W
            c.line(x0, y0, xm, ym, col)
            c.line(xm, ym, x1, y1, CYAN)
    return c


def draw_arc_bolt_frame(size, frame, total):
    """Looping 4-frame electric plasma orb for Arc Volley (16x16)."""
    c = Canvas(size, size)
    cx = cy = (size - 1) / 2.0
    c.disc(cx, cy, 4.2, CYAN_MID)
    c.disc(cx, cy, 2.8, CYAN_W)
    c.disc(cx, cy, 1.5, WHITE)
    # 4 rotating lightning tendrils
    for i in range(4):
        a = (i / 4.0) * math.tau + (frame / total) * math.tau
        x1 = cx + math.cos(a) * 6.5
        y1 = cy + math.sin(a) * 6.5
        xm = cx + math.cos(a + 0.35) * 4.0
        ym = cy + math.sin(a + 0.35) * 4.0
        c.line(cx + math.cos(a) * 2.0, cy + math.sin(a) * 2.0, xm, ym, WHITE)
        c.line(xm, ym, x1, y1, CYAN)
    return c


def draw_mine_orb_frame(size, frame, total):
    """Looping 4-frame armed plasma mine (12x12)."""
    c = Canvas(size, size)
    cx = cy = (size - 1) / 2.0
    pulse = frame in (1, 2)
    c.disc(cx, cy, 4.0, VIOLET_DK)
    c.ring(cx, cy, 3.8, 1.0, AMBER if pulse else GOLD_DK)
    c.disc(cx, cy, 2.0 if pulse else 1.5, WHITE if pulse else AMBER)
    for dx, dy in [(-5, 0), (5, 0), (0, -5), (0, 5)]:
        c.put(cx + dx, cy + dy, AMBER if pulse else ORANGE)
    return c


def write_png(path, width, height, rgba_bytes):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def main():
    rows = [
        ("vfx-blast-sm", 20, [draw_explosion_frame(20, f, 8, seed=11) for f in range(8)]),
        ("vfx-blast-md", 28, [draw_explosion_frame(28, f, 8, seed=23) for f in range(8)]),
        ("vfx-blast-lg", 36, [draw_explosion_frame(36, f, 8, seed=37) for f in range(8)]),
        ("vfx-plasma-blast", 36, [draw_explosion_frame(36, f, 8, seed=53, palette="plasma") for f in range(8)]),
        ("vfx-ship-death", 48, [draw_ship_death_frame(48, f, 10) for f in range(10)]),
        ("vfx-hit-spark", 16, [draw_hit_spark_frame(16, f, 6) for f in range(6)]),
        ("vfx-ricochet", 20, [draw_ricochet_frame(20, f, 6) for f in range(6)]),
        ("vfx-shield-cyan", 36, [draw_shield_loop_frame(36, f, 8, amber=False) for f in range(8)]),
        ("vfx-shield-amber", 36, [draw_shield_loop_frame(36, f, 8, amber=True) for f in range(8)]),
        ("vfx-shield-block", 36, [draw_shield_block_frame(36, f, 8) for f in range(8)]),
        ("vfx-warp-in", 36, [draw_warp_in_frame(36, f, 8) for f in range(8)]),
        ("vfx-collect", 32, [draw_collect_burst_frame(32, f, 7) for f in range(7)]),
        ("vfx-emp", 44, [draw_emp_frame(44, f, 8) for f in range(8)]),
        ("vfx-arc-bolt", 16, [draw_arc_bolt_frame(16, f, 4) for f in range(4)]),
        ("vfx-mine-orb", 12, [draw_mine_orb_frame(12, f, 4) for f in range(4)]),
    ]

    sheet_w = max(size * len(frames) for _, size, frames in rows)
    sheet_h = sum(size for _, size, _ in rows)
    sheet = Canvas(sheet_w, sheet_h)
    cells = {}

    y = 0
    for name, size, frames in rows:
        for i, frame in enumerate(frames):
            x = i * size
            sheet.blit(frame, x, y)
            cells[f"{name}-{i}"] = {"x": x, "y": y, "w": size, "h": size}
        y += size

    write_png(OUT_DIR / "vfx.png", sheet_w, sheet_h, sheet.buf)
    (OUT_DIR / "vfx.json").write_text(json.dumps(cells, indent=2) + "\n")
    print(f"Wrote vfx.png ({sheet_w}x{sheet_h}, {len(cells)} cells)")


if __name__ == "__main__":
    main()
