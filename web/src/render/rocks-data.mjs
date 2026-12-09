import { S } from '../runtime/scene-layout.mjs';
import { actLevel } from '../state/act-level.mjs';

// Shared metadata for the 8 C2 new rock types, prestige wave formatting, and
// 6-word-or-fewer introduction lines (nextSteps.md C2.2 & C2.4).
export const ROCK_KINDS = Object.freeze({
    NORMAL: 0,
    COMET: 1,
    MISSILE: 2,
    CLUSTER: 3,
    IRON: 4,
    MINE: 5,
    MAGNET: 6,
    SWARM: 7,
    PHASE: 8,
    SHARD: 9,
    MINE_SHOT: 10,
});

export const ROCK_TYPES = Object.freeze(
    [
        {
            kind: ROCK_KINDS.COMET,
            id: 'comet',
            name: 'Comet',
            group: 'campaign2',
            region: 1,
            hp: 1,
            line: 'Comets streak by on glowing trails.',
            detail: 'Small, fast and straight; a glowing line warns 0.8 s ahead. One hit.',
        },
        {
            kind: ROCK_KINDS.MISSILE,
            id: 'missile',
            name: 'Missile',
            group: 'campaign2',
            region: 2,
            hp: 1,
            line: 'Missiles chase you until shot down.',
            detail: 'Turns toward your ship at a limited rate, burns out after 4 s. One hit.',
        },
        {
            kind: ROCK_KINDS.CLUSTER,
            id: 'cluster',
            name: 'Cluster rock',
            group: 'campaign2',
            region: 3,
            hp: 1,
            line: 'Cluster rocks burst into six shards.',
            detail: 'Splits into a fast six-shard ring when broken. Break far away or dodge.',
        },
        {
            kind: ROCK_KINDS.IRON,
            id: 'iron',
            name: 'Iron rock',
            group: 'campaign2',
            region: 4,
            hp: 3,
            line: 'Iron rocks take three hits.',
            detail: 'Armoured iron takes three shots (cracks show each hit); Beam breaks it at once.',
        },
        {
            kind: ROCK_KINDS.MINE,
            id: 'mine',
            name: 'Mine',
            group: 'campaign2',
            region: 5,
            hp: 1,
            line: 'Shoot mines before they burst.',
            detail: 'Drifts slowly, pulses warning rings, then bursts into short-range shots.',
        },
        {
            kind: ROCK_KINDS.MAGNET,
            id: 'magnet',
            name: 'Magnet rock',
            group: 'campaign2',
            region: 6,
            hp: 1,
            line: 'Magnet rocks pull your ship.',
            detail: 'Gently pulls your ship toward it (disabled under calm forces). One hit.',
        },
        {
            kind: ROCK_KINDS.SWARM,
            id: 'swarm',
            name: 'Swarm',
            group: 'endless',
            region: 0,
            hp: 1,
            line: 'Swarms fly in tight formation.',
            detail: 'Endless-only (Prestige 2+): 5–8 tiny drones flying in line, V or wave.',
        },
        {
            kind: ROCK_KINDS.PHASE,
            id: 'phase',
            name: 'Phase rock',
            group: 'endless',
            region: 0,
            hp: 1,
            line: 'Phase rocks hurt only when solid.',
            detail: 'Endless-only (Prestige 2+): blinks between solid and intangible ghost on a rhythm.',
        },
    ].map(Object.freeze),
);

export const P2_COMBINED_LINE = 'Swarms and phase rocks join Endless.';

export const rockTypeByKind = (kind) => ROCK_TYPES.find((r) => r.kind === kind) ?? null;

export function prestigeOf(wave) {
    const n = Number.isFinite(wave) ? Math.max(1, Math.floor(wave)) : 1;
    return Math.floor((n - 1) / 30);
}

export function lapWaveOf(wave) {
    const n = Number.isFinite(wave) ? Math.max(1, Math.floor(wave)) : 1;
    return ((n - 1) % 30) + 1;
}

export function formatWave(wave, { short = false, pad = false, ascii = false } = {}) {
    const p = prestigeOf(wave);
    const lap = lapWaveOf(wave);
    const num = pad ? String(lap).padStart(2, '0') : String(lap);
    const sep = ascii ? ' - ' : ' · ';
    if (p <= 0) return short ? `W${num}` : `WAVE ${num}`;
    return short ? `P${p}${sep}W${num}` : `P${p}${sep}WAVE ${num}`;
}

export function campaignWaveOf(scene, level = scene?.[S.LEVEL_INDEX] | 0) {
    const lvl = level | 0;
    if (lvl <= 0) return null;
    const raw = Math.max(1, Math.floor(scene?.[S.WAVE] || 1));
    const first = scene?.[S.LEVEL_FIRST_WAVE] | 0 || (lvl - 1) * 5 + 1;
    const last = scene?.[S.LEVEL_LAST_WAVE] | 0 || first + 4;
    const total = Math.max(1, last - first + 1);
    const wave = Math.max(1, Math.min(total, raw - first + 1));
    return { level: lvl, wave, total, boss: wave === total };
}

export function waveLabel(scene, level = scene?.[S.LEVEL_INDEX] | 0, { ascii = false } = {}) {
    const campaign = campaignWaveOf(scene, level);
    if (campaign) {
        const sep = ascii ? ' - ' : ' · ';
        return campaign.boss
            ? `${actLevel(campaign.level).toUpperCase()}${sep}WAVE ${campaign.wave}/${campaign.total}${sep}BOSS`
            : `${actLevel(campaign.level).toUpperCase()}${sep}WAVE ${campaign.wave}/${campaign.total}`;
    }
    return formatWave(scene?.[S.WAVE] || 1, { ascii });
}
