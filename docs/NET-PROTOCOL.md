# Network Protocol Specification (`NET-PROTOCOL`)

Version: `1` (2026-12-18). Covers S3.5 for LAN co-op (S4) and future hosted rooms (S5).
Design rationale and threat model live in [`NETWORK-AND-SECURITY.md`](NETWORK-AND-SECURITY.md).

---

## 1. Transport & Limits

- **Transport:** WebSocket (`ws://` on LAN from the host's own HTTP server; `wss://` online in S5).
- **Encoding:** Binary frames (little-endian) for 50 Hz input (`0x01`) and snapshot (`0x02`) traffic; UTF-8 JSON text frames for lobby, handshake, pause, Upgrade Bay actions, and results.
- **Origin check:** Handshake rejects unknown `Origin` headers with `403`.
- **Size & rate caps:**
  - Binary input frame: fixed **20 bytes** (`INPUT_BYTES = 20`); rate capped to 60/s per socket (burst allowance above 50 Hz, excess dropped).
  - Binary snapshot frame: max **32,768 bytes** (`MAX_SNAPSHOT_BYTES`).
  - JSON control message: max **4,096 bytes** (`MAX_CONTROL_BYTES`); rate capped to **10/s** per socket.
  - Handshake timeout: **5 s** (`hello` required).
  - Idle timeout: **30 s** without message/ping.
  - Failed room joins: max **10/minute** per IP.

---

## 2. Settled Decisions (S1–S14)

- **Room code (LAN S4):** 4-digit CSPRNG passcode (`crypto.randomInt(1000, 10000)`); join links carry `?join=<code>`.
- **Session token:** 128-bit random hex (`16` bytes) bound to `(room, seat)` and issued at join/create; never placed in URLs or logs; required for `reconnect`.
- **Version compatibility:** Strict `buildInfo().id` check on `hello` (`version === 1` and `buildId === server.buildId`). A `-dirty` build pairs only with the identical `-dirty` build.
- **Creator authority:** Only seat `0` (verified by server-side seat binding, never a client flag) can mutate room mode/options (`level`, `startPrestige`, `friendlyFire`), launch (`start_run`), return to lobby, or close/kick.
- **Initials:** Validated to 1–3 uppercase `[A-Z0-9]` characters.

---

## 3. Lifecycle & Control Messages (JSON)

### Handshake
1. Client → Server: `{ "type": "hello", "version": 1, "buildId": "<buildInfo().id>" }`
2. Server → Client: `{ "type": "welcome", "version": 1, "buildId": "<id>", "lan": true }` or `{ "type": "error", "code": "VERSION_MISMATCH", "message": "Build mismatch — refresh the page." }` and closes `4001`.

### Lobby
- **Create:** `{ "type": "create_room", "initials": "P1", "profile": 0, "loadout": { "ship": 0, "primary": 0, "secondary": 0 }, "paint": "cobalt" }`
- **Join:** `{ "type": "join_room", "code": "4821", "initials": "P2", "profile": 0, "loadout": {...}, "paint": "amber" }`
- **Joined response (Server → Client):** `{ "type": "room_joined", "code": "4821", "seat": 0|1, "token": "<32-hex>", "room": <RoomState> }`
- **Lobby update (Client → Server):** `{ "type": "lobby_update", "ready"?, "initials"?, "loadout"?, "paint"?, "level"?, "startPrestige"?, "friendlyFire"? }` (`level`, `startPrestige`, `friendlyFire` host-only, unlocked before both ready).
- **Room state broadcast (Server → Both):** `{ "type": "room_state", "room": { "code", "phase": "lobby"|"playing"|"paused"|"results", "level", "startPrestige", "friendlyFire", "pausedBy", "waitingFor", "seats": [ { "connected", "initials", "loadout", "paint", "ready" }, ... ] } }`
- **Start (Host → Server):** `{ "type": "start_run" }` → Server boots headless `WasmHost`, broadcasts `{ "type": "run_started", "level", "startPrestige", "friendlyFire", "loadouts": [...], "paints": [...] }` and begins 50 Hz snapshots.

### In-Flight Control
- **Pause / Resume:** `{ "type": "pause" }` (any seat while playing/countdown), `{ "type": "resume" }` (only `pausedBy` or host `seat 0`, and only while `waitingFor === null`).
- **S9 Upgrade Bay (Endless only):** `{ "type": "upgrade_buy", "slot": 0..2 }`, `{ "type": "upgrade_reroll" }`, `{ "type": "upgrade_ready" }`. Server forwards to `web_upgrade_buy(seat, slot)` / `web_upgrade_reroll(seat)` and calls `web_upgrade_close()` once all pending pilots with points are ready.
- **Disconnect / Reconnect:** If a seat drops mid-run, server pauses WASM (`web_coop_pause(1)`), starts a **10 s grace timer**, and broadcasts `{ "type": "player_disconnected", "seat": 0|1, "graceMs": 10000 }`. Returning client authenticates (`hello`) and sends `{ "type": "reconnect", "code": "...", "token": "..." }` → receives `room_joined` + latest snapshot + `{ "type": "player_reconnected", "seat": 0|1 }`. If host disconnects without grace/on timeout or closes room, server sends `{ "type": "room_closed", "reason": "..." }`.
- **Completion:** `{ "type": "run_result", "result": { ... } }` delivered to both clients before optional `{ "type": "return_lobby" }`.
- **Latency probe:** `{ "type": "ping", "t": <clientMs> }` ↔ `{ "type": "pong", "t": <clientMs>, "serverTick": <tick> }`.

---

## 4. Binary Frames (Little-Endian)

### `0x01` Input Frame (Client → Server, fixed `20` bytes)
| Offset | Type | Field | Notes |
| --- | --- | --- | --- |
| `0` | `u8` | `msgType` | `0x01` |
| `1` | `u8` | `version` | `1` |
| `2` | `u8` | `buttons` | `1=fire`, `2=laser`, `4=precision`, `8=shield` (`& ~0x0f === 0`) |
| `3` | `u8` | `reserved` | `0` |
| `4` | `u32` | `seq` | Strictly monotonic per seat; stale (`seq <= lastSeq`) dropped |
| `8` | `u32` | `tick` | Client's latest known server tick |
| `12` | `i16` | `stickX` | Quantised `[-1, 1]` (`* 32767`) |
| `14` | `i16` | `stickY` | Quantised `[-1, 1]`; server rejects `hypot(x,y) > 1.02` |
| `16` | `i16` | `aimX` | Quantised `[-1, 1]` |
| `18` | `i16` | `aimY` | Quantised `[-1, 1]`; server rejects `hypot(x,y) > 1.02` |

### `0x02` Stateless Snapshot Frame (Server → Client, 50 Hz on LAN)
Self-contained snapshot deduplicating `2 × 2232`-float co-op scenes into one shared world + two per-seat slices (`web/src/net/snapshot.mjs`):

1. **Header (12 bytes):** `msgType:u8 (0x02)`, `version:u8 (1)`, `flags:u8` (`bit0 = BOSS_ACTIVE`, `bit1 = UPGRADE_STATES`), `pad:u8`, `tick:u32`, `toneHz:u16`, `pad2:u16`.
2. **Shared scalars (`SHARED_SCALAR_INDICES`):** `Float32` values identical for both pilots (`STATE`, clocks, wave/level/prestige, pickup, boss header scalars, team score, friendly fire).
3. **Shared live pools (count `u8` + active `(slot:u8, Float32[stride])` records):** `ROCKS` + `ROCK_EXTRA`, `ROCK_WARNS`, `UPGRADE_DROPS`, `PARTICLES`, `BULLETS`, plus when `flags & 1`: `BOSS` aux (`32 × f32`), `BOSS.PARTS`, `BOSS.SHOTS`, `BOSS.HAZARDS`, `BOSS.BODY`, `BOSS.BLOCKS`.
4. **Per-seat slice × 2 (`seat 0`, `seat 1`):** `PLAYER_SCALAR_INDICES` (`Float32`), `COOP_STATS` (`11 × f32`), active `WINGMEN`, and active `LOADOUT_SHOTS`. Decoder fills `SCENE_COOP_VERSION = 1` and `SCENE_COOP_ID = seat`.
5. **Optional Endless Upgrade Bay (`flags & 2`):** `2 × 24` `Int16` fields matching `web_upgrade_state(0..1)`.
