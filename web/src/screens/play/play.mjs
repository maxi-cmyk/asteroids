import { SECONDARIES } from '../../ship/catalogue.mjs';
import { S } from '../../runtime/scene-layout.mjs';
import { setAttr, setData, setHidden, setStyle, setVar } from '../../app/ui/dom.mjs';
import { campaignWaveOf, lapWaveOf, prestigeOf } from '../../render/rocks-data.mjs';
import { actLevel } from '../../state/act-level.mjs';

// An ability's card lives above its status text; look it up once per element.
const cards = new WeakMap();
const card = (node) => {
    if (!cards.has(node)) cards.set(node, node.closest('.ability'));
    return cards.get(node);
};
export function renderPlayHud({ hud, scene, update }) {
    // The HUD sits over the playfield, so it steps aside when the ship flies under it.
    const flying = scene[S.STATE] !== 0 && scene[S.SHIP_ALIVE];
    setData(document.body, 'shipTop', String(!!flying && scene[S.SHIP_Y] < 56));
    setData(
        document.body,
        'shipBottom',
        String(!!flying && scene[S.SHIP_Y] > 210 && scene[S.SHIP_X] < 200),
    );
    const lives = scene[S.STATE] === 0 ? 3 : scene[S.LIVES];
    update(hud.lives, String(lives).padStart(2, '0'));
    setVar(hud.lives, '--n', String(Math.max(0, Math.min(9, lives))));
    const shieldCard = card(hud.shieldStatus),
        laserCard = card(hud.laserStatus);
    if (shieldCard)
        setAttr(
            shieldCard,
            'data-state',
            scene[S.SHIELD] ? 'active' : scene[S.SHIELD_STORED] ? 'stored' : 'empty',
        );
    if (laserCard)
        setAttr(
            laserCard,
            'data-state',
            scene[S.CHARGING] ? 'charging' : scene[S.LASER_COOLDOWN_MS] > 0 ? 'cooling' : 'ready',
        );
    const rawWave = scene[S.WAVE] || 1;
    const campaign = campaignWaveOf(scene);
    const prestige = prestigeOf(rawWave);
    const waveLabel = document.getElementById('waveLabel');
    if (campaign) {
        if (waveLabel) update(waveLabel, `${actLevel(campaign.level).toUpperCase()} · WAVE`);
        update(
            hud.wave,
            campaign.boss
                ? `${campaign.wave}/${campaign.total} · BOSS`
                : `${campaign.wave}/${campaign.total}`,
        );
    } else {
        if (waveLabel) update(waveLabel, prestige > 0 ? `P${prestige} · WAVE` : 'WAVE');
        update(hud.wave, String(lapWaveOf(rawWave)).padStart(2, '0'));
    }
    update(hud.score, String(scene[S.SCORE]).padStart(6, '0'));
    update(hud.multiplier, `x${scene[S.MULTIPLIER] || 1}`);
    setStyle(hud.chainFill, 'width', `${Math.min(100, (scene[S.CHAIN_MS] / 3000) * 100)}%`);
    const ability = SECONDARIES[scene[S.SECONDARY_TYPE] || 0];
    const abilityLabel = document.getElementById('secondaryLabel');
    if (abilityLabel) update(abilityLabel, ability.name.toUpperCase());
    const windup = scene[S.SECONDARY_WINDUP] || ability.windup;
    const cooldown = scene[S.SECONDARY_COOLDOWN] || ability.cooldown;
    const laserText = scene[S.CHARGING]
        ? `CHARGING ${(scene[S.CHARGE_MS] / 1000).toFixed(1)}s`
        : scene[S.LASER_COOLDOWN_MS] > 0
          ? `${(scene[S.LASER_COOLDOWN_MS] / 1000).toFixed(1)}s`
          : 'READY';
    update(hud.laserStatus, laserText);
    setStyle(
        hud.laserFill,
        'width',
        `${scene[S.CHARGING] ? Math.min(100, (scene[S.CHARGE_MS] / windup) * 100) : scene[S.LASER_COOLDOWN_MS] > 0 ? Math.max(0, (1 - scene[S.LASER_COOLDOWN_MS] / cooldown) * 100) : 100}%`,
    );
    const wingmen = scene[S.UPG_WINGMEN] | 0;
    const wingEl = document.getElementById('wingmenHud');
    if (wingEl) {
        setHidden(wingEl, !wingmen);
        if (wingmen) update(wingEl, `WING ${'▸'.repeat(wingmen)}`);
    }
    const anchorEl = document.getElementById('anchorIcon');
    if (anchorEl) setHidden(anchorEl, !(scene[S.UPG_ANCHOR] | 0));
    const oc = scene[S.UPG_OVERCLOCK] | 0;
    const ocEl = document.getElementById('overclockPips');
    if (ocEl) {
        setHidden(ocEl, !oc);
        if (oc) update(ocEl, `${'●'.repeat(oc)}${'○'.repeat(Math.max(0, 5 - oc))}`);
    }
    update(
        hud.shieldStatus,
        scene[S.SHIELD] ? 'ACTIVE' : scene[S.SHIELD_STORED] ? 'STORED' : 'EMPTY',
    );
    update(hud.precisionStatus, scene[S.PRECISION] ? 'PRECISION ON' : 'PRECISION');
    if (hud.precisionStatus.classList.contains('active') !== !!scene[S.PRECISION])
        hud.precisionStatus.classList.toggle('active', !!scene[S.PRECISION]);
}
