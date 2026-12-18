#!/usr/bin/env python3
"""Generate web/assets/ui/upgrades.png (208x16, 13 x 16x16 pixel-art S9 upgrade icons).
No external dependencies — writes a crisp RGBA PNG directly via zlib/struct."""
import pathlib
import struct
import zlib

PAL = {
    "W": (255, 255, 255, 255),
    "C": (56, 224, 255, 255),
    "c": (27, 120, 168, 255),
    "B": (47, 107, 255, 255),
    "b": (24, 43, 110, 255),
    "A": (255, 211, 107, 255),
    "a": (196, 124, 24, 255),
    "P": (255, 79, 168, 255),
    "p": (158, 28, 98, 255),
}

# 13 icons in UPGRADE_MODS order (0..12), 16x16 each, upper-left lit.
ICONS = [
    [  # 0: Damage (crosshair bolt)
        "................",
        ".......PP.......",
        "......PWPP......",
        "....P.PWPP.P....",
        "...P..PWWP..P...",
        "..P..PPWWPP..P..",
        ".P..PPWWWWPP..P.",
        "PPPPWWWWWWWWPPPP",
        "PPPPWWWWWWWWPPPP",
        ".P..ppWWWWpp..P.",
        "..P..ppWWpp..P..",
        "...p..pWWp..p...",
        "....p.pWWp.p....",
        "......pWWp......",
        ".......pp.......",
        "................",
    ],
    [  # 1: Fire rate (twin pulse barrels)
        "................",
        "..........PP....",
        ".........PWWP...",
        "....PP...PWWP...",
        "...PWWP..pppp...",
        "...PWWP.........",
        "...pppp....PP...",
        "..........PWWP..",
        ".....PP...PWWP..",
        "....PWWP..pppp..",
        "....PWWP........",
        "....pppp...PP...",
        "..........PWWP..",
        "..........PWWP..",
        "..........pppp..",
        "................",
    ],
    [  # 2: Shot speed (comet bolt)
        "................",
        "................",
        ".........PP.....",
        "........PWWP....",
        ".......PPWWWP...",
        "....CCCCPWWWWP..",
        "..CCCCCCWWWWWWP.",
        ".WWWWWWWWWWWWWWP",
        ".CCCCCCCCWWWWWWp",
        "...cccccPWWWWp..",
        ".......ppWWWp...",
        "........pWWp....",
        ".........pp.....",
        "................",
        "................",
        "................",
    ],
    [  # 3: Secondary CD (overclock dial)
        "................",
        ".....CCCCCC.....",
        "...CCWWCCCCcc...",
        "..CWW......Ccc..",
        ".CW...AA.....cc.",
        ".C...AAW......c.",
        "CW..AAWW.......c",
        "C..AAWWWWAA....c",
        "C....aaWWAA....c",
        "C......WWAA....c",
        ".C....aAA.....c.",
        ".c...aA......cc.",
        "..cc........cc..",
        "...cccccccccc...",
        ".....cccccc.....",
        "................",
    ],
    [  # 4: Engines (twin afterburner)
        "................",
        "................",
        "......CCCC......",
        ".....CWWWWC.....",
        "....CCWWWWCC....",
        "...CWWbbbbWWC...",
        "..CWWbbbbbbWWC..",
        "..CCbbbbbbbbCC..",
        "...cAAWWWWAAc...",
        "....AAWWWWAA....",
        "...aAAWWWWAAa...",
        "..aA..AWWA..Aa..",
        ".a....AWWA....a.",
        "......aAAa......",
        ".......aa.......",
        "................",
    ],
    [  # 5: Combo window (linked chain)
        "................",
        "........CCCC....",
        ".......CWWWWC...",
        "......CWccccWC..",
        "......CW....WC..",
        "....CCCW..CCWc..",
        "...CWWWWCCWWc...",
        "..CWccCCWWWWc...",
        "..CW..CCccWC....",
        "..CW....WC......",
        "..cWccccWc......",
        "...cWWWWc.......",
        "....cccc........",
        "................",
        "................",
        "................",
    ],
    [  # 6: Power-up time (hourglass)
        "................",
        "..CCCCCCCCCCCC..",
        "..CWWWWWWWWWWc..",
        "...cCAAAAAAcc...",
        "....cAAWWAAc....",
        ".....cAWWAc.....",
        "......cWWc......",
        ".......WW.......",
        "......cWWc......",
        ".....cCWWCc.....",
        "....cC.WW.Cc....",
        "...cC.AWWA.Cc...",
        "..CWWAAAAAAWWc..",
        "..CCCCCCCCCCCC..",
        "................",
        "................",
    ],
    [  # 7: Magnet (horseshoe magnet)
        "................",
        "................",
        "..PPP......CCC..",
        ".PWWPP....CWWCC.",
        ".PWWPP....CWWCC.",
        ".PppPP....CccCC.",
        ".BBBBB....BBBBB.",
        ".BWWBB....BBWWB.",
        ".BWWBB....BBWWB.",
        "..BWWB....BWWB..",
        "..BWWBBBBBBWWB..",
        "...BWWWWWWWWB...",
        "....BBBBBBBB....",
        ".....bbbbbb.....",
        "................",
        "................",
    ],
    [  # 8: Extra life (armored heart)
        "................",
        "................",
        "...PPP....PPP...",
        "..PWWPP..PPPPP..",
        ".PWWWWPPPPPPPPP.",
        ".PWWWWPPPPPPPPP.",
        ".PWWWPPPPPPPPPP.",
        "..PPWWWWWWWWPP..",
        "...PPWWWWWWPP...",
        "....PPWWWWPP....",
        ".....PPWWPP.....",
        "......PPPP......",
        ".......pp.......",
        "................",
        "................",
        "................",
    ],
    [  # 9: Wingman (escort drone)
        "................",
        ".......CC.......",
        "......CWWC......",
        ".....CWWWWC.....",
        "....CCWWWWCC....",
        "...CWWBWWBWWC...",
        "..CWWBWWWWBWWC..",
        ".CWWBBWWWWBBWWC.",
        ".CCCbbbbbbbbCCC.",
        "..cc.cAAAAc.cc..",
        ".....AAWWAA.....",
        ".....aAWWAa.....",
        "......aAAa......",
        "................",
        "................",
        "................",
    ],
    [  # 10: Anchor (heavy anchor)
        "................",
        "......AAAA......",
        ".....AWWWWA.....",
        ".....AWaaWA.....",
        "......AAAA......",
        "...AAAAAAAAAA...",
        "...AWWWWWWWWaa..",
        "......AWWa......",
        "..AA..AWWa..AA..",
        ".AWWA.AWWa.AWWA.",
        ".AWWA.AWWa.AWWA.",
        "..AWWAAWWAAWWA..",
        "...AAWWWWWWAA...",
        ".....AAAAAA.....",
        "......aaaa......",
        "................",
    ],
    [  # 11: Shield reserve (hex shield)
        "................",
        "......CCCC......",
        "....CCWWWWCC....",
        "..CCWWCCCCWWCC..",
        "..CWWCbbbbCWWC..",
        "..CWCCbWWbCCWC..",
        "..CWCCbWWbCCWC..",
        "..CWCCbWWbCCWC..",
        "..CWWCbbbbCWWC..",
        "...CWWCCCCWWc...",
        "....CCWWWWcc....",
        ".....CCWWcc.....",
        "......Ccc.......",
        ".......c........",
        "................",
        "................",
    ],
    [  # 12: Piercing (drill lance)
        "................",
        "..............P.",
        "............PPP.",
        "..........PPWWP.",
        "........PPWWWP..",
        "......PPWWWWp...",
        "....CCWWWWpp....",
        "...CWWWWpp......",
        "..CWWWpp........",
        ".CWWpp..........",
        ".CWWp...........",
        "cCWp............",
        "cc..............",
        "................",
        "................",
        "................",
    ],
]


def chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(tag + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)


def write_png(path: pathlib.Path, width: int, height: int, rows: list[bytes]) -> None:
    raw = b"".join(b"\x00" + r for r in rows)
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    path.write_bytes(data)


def main() -> None:
    assert len(ICONS) == 13
    width, height = 16 * len(ICONS), 16
    rows = []
    for y in range(height):
        row = bytearray()
        for icon in ICONS:
            assert len(icon) == 16 and len(icon[y]) == 16
            for ch in icon[y]:
                row.extend(PAL.get(ch, (0, 0, 0, 0)))
        rows.append(bytes(row))
    out = pathlib.Path(__file__).resolve().parent.parent / "assets" / "ui" / "upgrades.png"
    write_png(out, width, height, rows)
    print(f"Wrote {out} ({width}x{height}, {out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
