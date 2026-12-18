# Setup, folders and branches

## Folders

| Folder | Holds | Built by |
| --- | --- | --- |
| `engine/src/`, `engine/include/`, `engine/core/` | The shared game: gameplay `.cpp`, headers, and the portable C17 core | the web build and PlatformIO |
| `engine/tests/` | The shared code tested on a PC (`host/` harness, `run_host.sh`) | CI, you |
| `firmware/` | `main.cpp`, `rock_random.cpp` and `HARDWARE.md` (wiring, parts, flashing) | PlatformIO |
| `platformio.ini` (root) | `src_dir = firmware`, `-I engine/include`, and `build_src_filter` adding `engine/src/` and `engine/core/` | PlatformIO |
| `web/` | The browser game and, later, the room server | Vercel, Railway |

`web/native/bridge.cpp` includes the engine's `.cpp` files directly, and `web/build.mjs` compiles
`engine/core/*.c`, `engine/src/display.cpp` and `engine/src/sound.cpp` beside it. Only `firmware/`
and `platformio.ini` are handheld-only.

## Commands

Run each from the repository root unless noted.

```sh
cd web && npm ci && npm run check   # lint, format check, WASM builds and the browser suite
sh engine/tests/run_host.sh         # strict C17 core and gameplay checks on this machine
pio run                             # the ESP32 build (~/.platformio/penv/bin/pio if pio is not on PATH)
sh tools/format-core.sh             # format the portable core
```

Editor caches and machine-specific outputs are ignored: `.cache/clangd/` holds the C/C++
symbol index; `compile_commands.json` is regenerated with `pio run -t compiledb`. Deleting
these does not change game source; clangd can recreate its cache while the editor is open.
`web/dist/` and `.pio/build/` are generated builds. Keep the current web build available
while playtesting. `npm start` (or `node web/serve.mjs`) rebuilds a missing `game.wasm`
automatically before starting the local server. Keep dependencies, tests, asset sources
and build tools.

Wiring and flashing the handheld: [firmware/HARDWARE.md](../firmware/HARDWARE.md).

## Branches

- **`main`** is what is deployed. Nothing lands on it except a release from `dev` or a hotfix, and
  every merge is tagged.
- **`dev`** is staging and where daily work goes, directly or on a short branch (`feat/...`) merged
  back by pull request.
- **Release:** open a pull request `dev` → `main`, let CI pass, check staging, merge with a merge
  commit (not a squash), tag the merge, and add the `CHANGELOG.md` entry.
- **Hotfix:** branch from `main` (`fix/...`), pull request to `main`, tag, then merge `main` back
  into `dev` straight away.
- **Handheld work** is an ordinary feature branch off `dev`; the firmware is not deployed, so its
  release is a tag and a flashed board noted in `docs/ACCEPTANCE.md`.

CI (`.github/workflows/check.yml`) runs on every push and pull request to `dev` and `main`: the web
check, the host tests, and `pio run` when `engine/`, `firmware/` or `platformio.ini` changed.

## ESP32 handheld baseline & budget (S8.1)

Measured on `feat/s8-handheld` (`pio run`, `espressif32@6.12.0`, `esp32dev`):

- **Flash:** `794,353 / 1,310,720` bytes (`60.6%` of default OTA partition; budget `≤ 70%`).
- **RAM (static/data+bss):** `47,836 / 327,680` bytes (`14.6%`). Budget: `< 50%` dynamic RAM / free heap at worst moment.
- **Worst-case entity caps:** `BULLET_MAX = 12`, `ASTEROID_MAX = 24`, `SENTINEL_SHOT_MAX = 6`.
- **Pending hardware measurements (not yet measured on physical board):** loop frame time, I²C refresh duration at `400 kHz` vs `800 kHz` (`OLED_I2C_CLOCK_HZ`), `game_ms / wall_ms` ratio, and worst-case free heap during play.

## LAN Co-op Hosting (`npm run host`)

Run two-player co-op over a local network from one computer:

```sh
cd web && npm run build && npm run host
```

- **Interfaces & security:** `--lan` binds `0.0.0.0:4173` (overridable via `PORT=...`) and serves both the game page and `/ws` WebSocket endpoint from the same origin over plain HTTP/WS (`local network only, not encrypted`). Rooms are protected by a CSPRNG 4-digit passcode and WebSocket `Origin` checks.
- **macOS / Windows firewall:** Allow incoming connections for `node` on the first launch if prompted by the OS firewall.
- **Same subnet & AP isolation:** Both machines must be on the same Wi-Fi/LAN subnet. Guest Wi-Fi networks with AP/client isolation block peer-to-peer HTTP/WS connections.
- **Guest gamepads on plain HTTP:** Chromium and Safari may hide `navigator.getGamepads()` on non-localhost `http://<host-ip>` origins (non-secure context); use keyboard + mouse on the guest if the browser withholds the Gamepad API over plain HTTP.
