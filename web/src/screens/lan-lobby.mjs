import { NetClient } from '../net/client.mjs';
import { qrSvg } from '../net/qr.mjs';
import { element, setHidden, setProp, setText } from '../app/ui/dom.mjs';
import {
    PRIMARIES,
    SECONDARIES,
    SHIPS,
    indexOf,
    loadoutText,
    sanitizeLoadout,
} from '../ship/catalogue.mjs';
import { LEVELS } from '../state/campaign-data.mjs';
import { actLevel } from '../state/act-level.mjs';
import { buildInfo } from '../version.mjs';

export class LanLobby {
    constructor(app) {
        this.app = app;
        this.mode = 'local'; // 'local' | 'lan'
        this.available = false;
        this.lanInfo = null;
        this.client = null;
        this.statusMessage = '';
        this.qrBuiltUrl = '';
        this.diagTimer = null;
        this.#wire();
    }

    async probeServer() {
        try {
            const res = await fetch('./api/lan-info', { cache: 'no-store' });
            if (!res.ok) return;
            const info = await res.json();
            if (!info?.ok) return;
            this.available = true;
            this.lanInfo = info;
            const tab = document.getElementById('lobbyTabLan');
            if (tab) tab.hidden = false;
            this.#syncModeTabs();

            const join = new URLSearchParams(location.search).get('join');
            if (join && /^[A-Za-z0-9]{4,8}$/.test(join)) {
                const input = document.getElementById('lanJoinCode');
                if (input) input.value = join.toUpperCase();
                this.setMode('lan');
                this.app.navigation?.request('lobby');
            }
        } catch {}
    }

    setMode(mode) {
        this.mode = mode === 'lan' && this.available ? 'lan' : 'local';
        this.#syncModeTabs();
        this.render();
    }

    reset() {
        if (!this.client) this.statusMessage = '';
        this.render();
    }

    #wire() {
        const localTab = document.getElementById('lobbyTabLocal');
        const lanTab = document.getElementById('lobbyTabLan');
        localTab?.addEventListener('click', () => this.setMode('local'));
        lanTab?.addEventListener('click', () => this.setMode('lan'));

        const modeSel = document.getElementById('lanModeSelect');
        if (modeSel) {
            modeSel.replaceChildren(
                ...(() => {
                    const endless = document.createElement('option');
                    endless.value = '0';
                    endless.textContent = 'Endless co-op';
                    return [
                        endless,
                        ...LEVELS.map((l) => {
                            const o = document.createElement('option');
                            o.value = String(l.level);
                            o.textContent = `${actLevel(l.level)} · ${l.region.name}`;
                            return o;
                        }),
                    ];
                })(),
            );
            modeSel.addEventListener('change', () => {
                const level = Math.max(0, Math.min(12, Number(modeSel.value) || 0));
                this.client?.sendControl({
                    type: 'lobby_update',
                    level,
                    ...(level > 0 ? { startPrestige: 0 } : {}),
                });
                this.render();
            });
        }

        document
            .getElementById('lanCreateBtn')
            ?.addEventListener('click', () => this.#createRoom());
        document.getElementById('lanJoinBtn')?.addEventListener('click', () => this.#joinRoom());
        document.getElementById('lanJoinCode')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.#joinRoom();
            }
        });
        document.getElementById('lanCopyUrlBtn')?.addEventListener('click', async () => {
            const url = document.getElementById('lanJoinUrl')?.textContent || '';
            try {
                await navigator.clipboard?.writeText(url);
                this.statusMessage = 'Join link copied.';
            } catch {
                this.statusMessage = 'Copy link from the box above.';
            }
            this.render();
        });

        document.getElementById('lanFriendly')?.addEventListener('change', (e) => {
            this.client?.sendControl({ type: 'lobby_update', friendlyFire: !!e.target.checked });
        });
        document.getElementById('lanPrestigeInput')?.addEventListener('change', (e) => {
            const val = Math.max(0, Math.min(99, Number(e.target.value) || 0));
            this.client?.sendControl({ type: 'lobby_update', startPrestige: val });
        });

        for (let seat = 0; seat < 2; seat++) {
            document.getElementById(`lanInitials${seat}`)?.addEventListener('change', (e) => {
                const clean =
                    String(e.target.value || '')
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '')
                        .slice(0, 3) || `P${seat + 1}`;
                e.target.value = clean;
                this.client?.sendControl({ type: 'lobby_update', initials: clean });
            });
            document.getElementById(`lanReady${seat}`)?.addEventListener('click', () => {
                const current = !!this.client?.room?.seats?.[seat]?.ready;
                this.client?.sendControl({ type: 'lobby_update', ready: !current });
            });
        }

        document.getElementById('lanStartBtn')?.addEventListener('click', () => {
            this.client?.sendControl({ type: 'start_run' });
        });
        document.getElementById('lanLeaveBtn')?.addEventListener('click', () => this.leave());
    }

    #localPlayerPayload(fallbackInitials) {
        const { app } = this;
        const profile = app.profileStore.activeProfile;
        const kit = sanitizeLoadout(app.loadouts.get(profile));
        const paint = app.hangarStore.paints?.[profile] || 'cobalt';
        return {
            initials: fallbackInitials,
            profile,
            paint,
            loadout: {
                ship: indexOf('ship', kit.ship),
                primary: indexOf('primary', kit.primary),
                secondary: indexOf('secondary', kit.secondary),
            },
        };
    }

    #ensureClient() {
        if (this.client && this.client.state !== 'closed') return this.client;
        const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${proto}//${location.host}/ws`;
        this.client = new NetClient({
            url: wsUrl,
            buildId: buildInfo().id,
            onRoomState: (room) => {
                if (this.app.runtime?.isNet && room?.phase === 'lobby' && this.app.runtime.result) {
                    this.app.leaveLan(false);
                }
                this.render();
                if (this.app.runtime?.isNet) this.app.draw();
            },
            onRunStarted: (startInfo) => {
                this.statusMessage = '';
                this.app.enterLanRun(this.client, this.client.seat, startInfo);
            },
            onSnapshot: (snap) => {
                if (!this.app.runtime?.isNet) return;
                this.app.runtime.applySnapshot(snap);
                this.app.upgradeBay?.sync();
                this.app.navigation?.sync();
                this.app.draw();
            },
            onResult: (result) => {
                if (!this.app.runtime?.isNet) return;
                this.app.runtime.applyResult(result);
                this.app.upgradeBay?.sync();
                this.app.draw();
            },
            onClosed: (reason) => {
                this.statusMessage = reason || 'Room closed.';
                clearInterval(this.diagTimer);
                this.diagTimer = null;
                this.client = null;
                if (this.app.runtime?.isNet) this.app.leaveLan(true, this.statusMessage);
                this.render();
            },
            onError: (err) => {
                this.statusMessage = err?.message || 'Network error.';
                this.render();
            },
        });
        clearInterval(this.diagTimer);
        this.diagTimer = setInterval(() => {
            if (this.client && this.app.navigation?.screen === 'lobby') this.render();
        }, 1000);
        return this.client;
    }

    async #createRoom() {
        this.statusMessage = 'Creating LAN room…';
        this.render();
        try {
            const client = this.#ensureClient();
            const preLevel = this.app.pendingLevel || 0;
            const prePrestige = this.app.pendingStartPrestige || 0;
            await client.createRoom(this.#localPlayerPayload('P1'));
            if (preLevel > 0 || prePrestige > 0) {
                client.sendControl({
                    type: 'lobby_update',
                    level: preLevel,
                    startPrestige: preLevel ? 0 : prePrestige,
                });
            }
            this.statusMessage = '';
        } catch (err) {
            this.statusMessage = err.message || 'Could not create room.';
        }
        this.render();
    }

    async #joinRoom() {
        const input = document.getElementById('lanJoinCode');
        const code = String(input?.value || '')
            .trim()
            .toUpperCase();
        if (!/^[A-Z0-9]{4,8}$/.test(code)) {
            this.statusMessage = 'Enter a 4-digit room code.';
            this.render();
            return;
        }
        this.statusMessage = `Joining room ${code}…`;
        this.render();
        try {
            const client = this.#ensureClient();
            await client.joinRoom(code, this.#localPlayerPayload('P2'));
            this.statusMessage = '';
        } catch (err) {
            this.statusMessage = err.message || 'Could not join room.';
        }
        this.render();
    }

    leave() {
        clearInterval(this.diagTimer);
        this.diagTimer = null;
        if (this.client) {
            if (this.client.seat === 0) this.client.sendControl({ type: 'close_room' });
            this.client.close('Left LAN lobby');
            this.client = null;
        }
        if (this.app.runtime?.isNet) this.app.leaveLan(false);
        this.statusMessage = '';
        this.render();
    }

    #syncModeTabs() {
        const localTab = document.getElementById('lobbyTabLocal');
        const lanTab = document.getElementById('lobbyTabLan');
        const localPanel = document.getElementById('localLobbyPanel');
        const lanPanel = document.getElementById('lanLobbyPanel');
        const isLan = this.mode === 'lan' && this.available;
        localTab?.setAttribute('aria-pressed', String(!isLan));
        lanTab?.setAttribute('aria-pressed', String(isLan));
        if (localPanel) setHidden(localPanel, isLan);
        if (lanPanel) setHidden(lanPanel, !isLan);
        const title = document.getElementById('screenTitle');
        if (title && this.app.navigation?.screen === 'lobby') {
            title.textContent = isLan ? 'LAN co-op' : 'Local co-op';
        }
        const lobbyTitle = document.getElementById('lobbyTitle');
        if (lobbyTitle) {
            lobbyTitle.textContent = isLan ? 'LAN co-op' : 'Local co-op';
        }
    }

    render() {
        this.#syncModeTabs();
        if (this.mode !== 'lan') return;

        const room = this.client?.room;
        const inRoom = !!room;
        const joinCreate = document.getElementById('lanJoinCreate');
        const roomPanel = document.getElementById('lanRoomPanel');
        if (joinCreate) setHidden(joinCreate, inRoom);
        if (roomPanel) setHidden(roomPanel, !inRoom);

        const gamepadNote = document.getElementById('lanGamepadNote');
        if (gamepadNote) {
            const secure = typeof window !== 'undefined' && window.isSecureContext;
            gamepadNote.hidden = secure;
            if (!secure) {
                gamepadNote.textContent =
                    'Browser note: plain HTTP disables the Gamepad API on non-localhost devices; use keyboard + mouse if controllers are hidden.';
            }
        }

        if (!inRoom) {
            const st = document.getElementById('lanLandingStatus');
            if (st) st.textContent = this.statusMessage;
            return;
        }

        const seat = this.client.seat;
        const isHost = seat === 0;
        const bothReady = !!room.seats?.[0]?.ready && !!room.seats?.[1]?.ready;
        const baseUrl = this.lanInfo?.lanUrls?.[0] || `${location.origin}/`;
        const joinUrl = `${baseUrl.replace(/\/$/, '')}/?join=${room.code}`;

        setText(element('lanRoomCode'), room.code);
        setText(element('lanJoinUrl'), joinUrl);
        if (this.qrBuiltUrl !== joinUrl) {
            this.qrBuiltUrl = joinUrl;
            const qrBox = document.getElementById('lanQr');
            if (qrBox) {
                try {
                    qrBox.innerHTML = qrSvg(joinUrl);
                } catch {
                    qrBox.textContent = '';
                }
            }
        }

        const diag = this.client.updateDiagnosticsNow();
        const diagEl = document.getElementById('lanRoomDiag');
        if (diagEl) {
            const rtt = diag.samples ? `${Math.round(diag.rttMs)} ms RTT` : 'Connected';
            diagEl.textContent = `Build ${this.client.buildId} · ${rtt}`;
        }

        const modeSel = document.getElementById('lanModeSelect');
        if (modeSel) {
            modeSel.value = String(room.level || 0);
            setProp(modeSel, 'disabled', !isHost || bothReady);
        }
        const prestigeWrap = document.getElementById('lanPrestigeWrap');
        const prestigeInput = document.getElementById('lanPrestigeInput');
        if (prestigeWrap) setHidden(prestigeWrap, (room.level || 0) > 0);
        if (prestigeInput) {
            prestigeInput.value = String(room.startPrestige || 0);
            setProp(prestigeInput, 'disabled', !isHost || bothReady || (room.level || 0) > 0);
        }
        const friendly = document.getElementById('lanFriendly');
        if (friendly) {
            friendly.checked = !!room.friendlyFire;
            setProp(friendly, 'disabled', !isHost || bothReady);
        }

        for (let i = 0; i < 2; i++) {
            const s = room.seats?.[i];
            const isLocal = i === seat;
            const statusEl = document.getElementById(`lanSlot${i}Status`);
            const sumEl = document.getElementById(`lanSlot${i}Summary`);
            const initialsEl = document.getElementById(`lanInitials${i}`);
            const readyBtn = document.getElementById(`lanReady${i}`);
            if (statusEl) {
                statusEl.textContent = !s
                    ? 'Waiting for guest to join…'
                    : `${s.initials} · ${s.ready ? 'READY' : s.connected ? 'Connected' : 'Reconnecting…'}`;
            }
            if (sumEl) {
                sumEl.textContent = s
                    ? `${loadoutText({ ship: SHIPS[s.loadout?.ship]?.id, primary: PRIMARIES[s.loadout?.primary]?.id, secondary: SECONDARIES[s.loadout?.secondary]?.id })} · Paint ${s.paint}`
                    : 'No pilot yet';
            }
            if (initialsEl) {
                initialsEl.hidden = !isLocal;
                if (isLocal && document.activeElement !== initialsEl) {
                    initialsEl.value = (s?.initials || `P${i + 1}`).trim();
                }
                initialsEl.disabled = !!s?.ready;
            }
            if (readyBtn) {
                readyBtn.hidden = !isLocal;
                readyBtn.disabled = !s;
                readyBtn.setAttribute('aria-pressed', String(!!s?.ready));
                readyBtn.textContent = s?.ready ? 'Ready · Cancel' : `Ready P${i + 1}`;
            }
        }

        const startBtn = document.getElementById('lanStartBtn');
        if (startBtn) {
            startBtn.hidden = !isHost;
            startBtn.disabled =
                !isHost || !room.seats?.[0]?.connected || !room.seats?.[1]?.connected || !bothReady;
        }
        const leaveBtn = document.getElementById('lanLeaveBtn');
        if (leaveBtn) leaveBtn.textContent = isHost ? 'Close room' : 'Leave room';

        const statusText =
            this.statusMessage ||
            (!room.seats?.[1]
                ? `Share code ${room.code} or link with Player 2.`
                : !bothReady
                  ? 'Both pilots ready up when equipment and rules are set.'
                  : isHost
                    ? 'Both pilots ready. Press Launch together.'
                    : 'Ready! Waiting for Host (P1) to launch…');
        setText(element('lanLobbyStatus'), statusText);
    }
}
