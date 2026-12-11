#!/usr/bin/env python3
"""Generate web/assets/ui/achievements.png (112x16, 7 x 16x16 pixel-art C4 icons).
Order: 0 trophy, 1 campaign, 2 bosses, 3 combat, 4 endless, 5 coop, 6 hidden."""
import pathlib
import struct
import zlib

PAL = {
    "W": (255, 255, 255, 255),
    "C": (56, 224, 255, 255),
    "c": (27, 120, 168, 255),
    "B": (47, 107, 255, 255),
    "A": (255, 211, 107, 255),
    "a": (196, 124, 24, 255),
    "P": (255, 79, 168, 255),
    "p": (158, 28, 98, 255),
}

ICONS = [
    [  # 0: Trophy
        "................",
        "....AAAAAAAA....",
        "..AAAWWAAAAAaa..",
        ".A.AAWWAAAAAaa.a",
        ".A.AAWWAAAAaaa.a",
        "..AAAWAAAAaaa.a.",
        "...AAAAAAAAaaa..",
        "....AAAAAAaaa...",
        ".....AAAAaaa....",
        ".......AAa......",
        ".......AAa......",
        "......AAAaa.....",
        "....AAAAAAAaa...",
        "...AAAAAAAAaaa..",
        "................",
        "................",
    ],
    [  # 1: Campaign (star)
        "................",
        ".......AA.......",
        ".......AA.......",
        "......AWAA......",
        "......AWAA......",
        ".AAAAAWWAAAAAAA.",
        "..AAAAWWAAAAAA..",
        "...AAAWWAAAAA...",
        "....AAAAAAAA....",
        "....AAAAAAAa....",
        "...AAAAaaAAAa...",
        "...AAaa..aaAA...",
        "..AAa......aAA..",
        "..Aa........aA..",
        "................",
        "................",
    ],
    [  # 2: Bosses (crowned skull)
        "................",
        "...A...AA...A...",
        "...AA.AAAA.AA...",
        "...AAAAAAAAAA...",
        "....PPPPPPPP....",
        "...PPWWPPWWPP...",
        "..PPPWWPPWWPPP..",
        "..PPPPPPPPPPPP..",
        "..PP..PPPP..PP..",
        "..PP..PPPP..PP..",
        "...PPPPPPPPpp...",
        "....PPpPPpPp....",
        "....pP.pP.pP....",
        "....pp.pp.pp....",
        "................",
        "................",
    ],
    [  # 3: Combat & Score (crosshair)
        "................",
        ".......CC.......",
        ".......CC.......",
        ".....CCCCCC.....",
        "...CC..CC..CC...",
        "..CC...WW...CC..",
        "..C....WW....C..",
        ".CCCCWWWWWWCCCC.",
        ".CCCCWWWWWWCCCC.",
        "..c....WW....c..",
        "..cc...WW...cc..",
        "...cc..cc..cc...",
        ".....cccccc.....",
        ".......cc.......",
        ".......cc.......",
        "................",
    ],
    [  # 4: Endless & Bay (infinity loop)
        "................",
        "................",
        "................",
        "...CCC....CCC...",
        "..CWWCC..CCWWC..",
        ".CW..CCC..CC.WC.",
        ".C....CCCC....C.",
        ".C.....CC.....C.",
        ".c....cccc....c.",
        ".cc..cc..cc..cc.",
        "..cccc....cccc..",
        "...cc......cc...",
        "................",
        "................",
        "................",
        "................",
    ],
    [  # 5: Co-op (twin ships)
        "................",
        ".......C........",
        "......CWC.......",
        ".....CWWCC......",
        "....CCWWWCC.....",
        "...CccWWWccC....",
        ".....cc.cc......",
        "................",
        ".......A........",
        "......AWA.......",
        ".....AWWAA......",
        "....AAWWWAA.....",
        "...AaaWWWaaA....",
        ".....aa.aa......",
        "................",
        "................",
    ],
    [  # 6: Hidden (mystery ?)
        "................",
        ".....PPPPPP.....",
        "....PWWPPPPP....",
        "...PW..PPPPPP...",
        "...P....PPPPP...",
        "........PPPPp...",
        ".......PPPPp....",
        "......PPPPp.....",
        "......PPpp......",
        "......PPp.......",
        "................",
        "......WW........",
        "......PPp.......",
        "......pp........",
        "................",
        "................",
    ],
]


def write_png(path: pathlib.Path, width: int, height: int, pixels: bytes) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(pixels[y * stride : (y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def main() -> None:
    w, h = len(ICONS) * 16, 16
    buf = bytearray(w * h * 4)
    for idx, grid in enumerate(ICONS):
        assert len(grid) == 16 and all(len(row) == 16 for row in grid), f"bad icon {idx}"
        for y, row in enumerate(grid):
            for x, ch in enumerate(row):
                if ch == ".":
                    continue
                px = idx * 16 + x
                off = (y * w + px) * 4
                buf[off : off + 4] = bytes(PAL[ch])
    out = pathlib.Path(__file__).resolve().parent.parent / "assets" / "ui" / "achievements.png"
    write_png(out, w, h, bytes(buf))
    print(f"Wrote {out} ({w}x{h})")


if __name__ == "__main__":
    main()
