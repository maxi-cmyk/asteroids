"""Build the shipped C2 special-rock atlas (assets/rocks.png + assets/rocks.json).

Reuses the approved pixel-art painters from tools/make-rock-drafts.py so the
shipped sprites match the approved sheets pixel-for-pixel. Zero dependencies.
"""
from pathlib import Path
import importlib.util
import json
import math

ROOT = Path(__file__).resolve().parents[1]

spec = importlib.util.spec_from_file_location(
    'make_rock_drafts', Path(__file__).resolve().parent / 'make-rock-drafts.py'
)
drafts = importlib.util.module_from_spec(spec)
spec.loader.exec_module(drafts)

Canvas = drafts.Canvas


def build_sprites():
    sprites = []
    add = lambda name, spr: sprites.append((name, spr))

    # 1. Comet (3 flight frames, 40x20)
    comet_states = drafts.make_comet_states()
    for i in range(3):
        add(f'c2-comet-{i}', comet_states[2 + i][1])

    # 2. Missile (16 headings for cruise and sputter, 28x28)
    # Base missile points LEFT (angle = pi). Heading index d corresponds to angle d*tau/16
    # where d=0 points RIGHT, d=8 points LEFT.
    base_cruise_0 = drafts.build_base_missile(flame_mode=1)
    base_cruise_1 = drafts.build_base_missile(flame_mode=2)
    base_sputter = drafts.build_base_missile(flame_mode=3)
    for d in range(16):
        # Rotate from base LEFT (pi) to target direction d*tau/16.
        delta = d * math.tau / 16.0 - math.pi
        add(f'c2-missile-a-{d}', drafts.rotate_sprite(base_cruise_0, delta, 28))
        add(f'c2-missile-b-{d}', drafts.rotate_sprite(base_cruise_1, delta, 28))
        add(f'c2-missile-sputter-{d}', drafts.rotate_sprite(base_sputter, delta, 28))

    # 3. Cluster rock (8 rotation frames + fracture + 4 shard rotations)
    for f in range(8):
        add(f'c2-cluster-{f}', drafts.draw_cluster_rock(f * math.tau / 8.0, fracture=False))
    add('c2-cluster-fracture', drafts.draw_cluster_rock(0.15, fracture=True))
    for f in range(4):
        sh = Canvas(12, 12)
        drafts.draw_mini_rock_chunk(sh, 6.0, 6.0, 3.6, f * math.tau / 4.0, (-0.5, -0.5), 0.1)
        add(f'c2-shard-{f}', sh)

    # 4. Iron rock (HP 3, 2, 1 × 8 rotations + clang spark flash)
    for hp in (3, 2, 1):
        for f in range(8):
            add(f'c2-iron-{hp}-{f}', drafts.draw_iron_rock(hp, f * math.tau / 8.0, False))
    add('c2-iron-clang', drafts.draw_iron_rock(2, 0.0, True))

    # 5. Mine (4 stages: idle, pulse1, pulse2, imminent + burst pellet)
    for st in range(4):
        add(f'c2-mine-{st}', drafts.draw_mine(st))
    pellet = Canvas(8, 8)
    pellet.rect(2, 2, 4, 4, 'red')
    pellet.rect(3, 3, 2, 2, 'white')
    pellet.outline('outline')
    add('c2-mine-shot', pellet)

    # 6. Magnet rock (8 rotations active, 2 pull field overlays, 8 rotations calm forces)
    for f in range(8):
        add(f'c2-magnet-{f}', drafts.draw_magnet_rock(f * math.tau / 8.0, -1))
        add(f'c2-magnet-calm-{f}', drafts.draw_magnet_rock(f * math.tau / 8.0, -2))
    add('c2-magnet-pull-0', drafts.draw_magnet_rock(0.0, 0))
    add('c2-magnet-pull-1', drafts.draw_magnet_rock(0.0, 1))

    # 7. Swarm drone (level f0/f1, bank up, bank down)
    add('c2-swarm-0', drafts.draw_drone(0, 0))
    add('c2-swarm-1', drafts.draw_drone(0, 1))
    add('c2-swarm-up', drafts.draw_drone(-1, 0))
    add('c2-swarm-down', drafts.draw_drone(1, 1))

    # 8. Phase rock (8 rotations solid & ghost, plus phase-out & phase-in telegraphs)
    for f in range(8):
        add(f'c2-phase-solid-{f}', drafts.draw_phase_rock('solid', f * math.tau / 8.0))
        add(f'c2-phase-ghost-{f}', drafts.draw_phase_rock('ghost', f * math.tau / 8.0))
    add('c2-phase-out', drafts.draw_phase_rock('phase_out', 0.0))
    add('c2-phase-in', drafts.draw_phase_rock('phase_in', 0.0))

    return sprites


def pack(sprites, max_w=512):
    x = y = row_h = 0
    cells = {}
    placed = []
    for name, spr in sprites:
        if x + spr.w > max_w:
            x = 0
            y += row_h + 2
            row_h = 0
        cells[name] = {'x': x, 'y': y, 'w': spr.w, 'h': spr.h}
        placed.append((x, y, spr))
        x += spr.w + 2
        row_h = max(row_h, spr.h)
    atlas = Canvas(max_w, y + row_h)
    for px, py, spr in placed:
        atlas.blit(spr, px, py, scale=1)
    return atlas, cells


def main():
    sprites = build_sprites()
    atlas, cells = pack(sprites)
    png_path = ROOT / 'assets' / 'rocks.png'
    json_path = ROOT / 'assets' / 'rocks.json'
    drafts.write_png(png_path, atlas)
    json_path.write_text(json.dumps(cells, indent=2) + '\n')
    print(f'wrote {png_path.relative_to(ROOT)} ({atlas.w}x{atlas.h}, {len(cells)} cells)')


if __name__ == '__main__':
    main()
