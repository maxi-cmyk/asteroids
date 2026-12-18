import { element, setHidden } from '../../app/ui/dom.mjs';
import { accuracyText } from '../../state/records.mjs';
import { ALL_BOSS_SHEETS, KINDS } from '../../boss/scene.mjs';
import { renderLeaderboard } from '../leaderboard.mjs';
import { LEVELS, STAR_BITS, STAR_NAMES, clock } from '../../state/campaign-data.mjs';
import { actLevel } from '../../state/act-level.mjs';
import { formatWave } from '../../render/rocks-data.mjs';
import {
    ACHIEVEMENTS,
    ACHIEVEMENT_CATEGORIES,
    VALID_UNLOCK_KEYS,
    tierKey,
} from '../../achievements/list.mjs';

// The three filters are chip groups that drive hidden selects, so the stored
// filter state and the reset logic keep working on plain values.
let chipsWired = false;
function wireChips() {
    if (chipsWired) return;
    chipsWired = true;
    for (const group of document.querySelectorAll('.records-filters .chips')) {
        const select = element(group.dataset.for);
        group.addEventListener('click', (event) => {
            const button = event.target.closest('button[data-value]');
            if (!button || button.disabled || select.value === button.dataset.value) return;
            select.value = button.dataset.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
        });
    }
}
function syncChips() {
    for (const group of document.querySelectorAll('.records-filters .chips')) {
        const select = element(group.dataset.for);
        for (const button of group.querySelectorAll('button[data-value]')) {
            const on = button.dataset.value === select.value;
            if (button.getAttribute('aria-pressed') !== String(on))
                button.setAttribute('aria-pressed', String(on));
            if (button.disabled !== select.disabled) button.disabled = select.disabled;
        }
    }
}

// The boss log: one tile per boss and mini-boss. Defeated ones show in colour with a
// count; the rest are silhouettes that say where they wait.
function buildBossLog(bossArt) {
    const log = element('recordsBossLog');
    if (log.childElementCount) return log;
    for (const [index, info] of KINDS.entries()) {
        const tile = document.createElement('figure');
        tile.dataset.kind = String(index);
        tile.dataset.mini = String(info.mini);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = info.mini ? 48 : 64;
        canvas.setAttribute('aria-hidden', 'true');
        const name = document.createElement('figcaption');
        const label = document.createElement('b');
        const count = document.createElement('span');
        name.append(label, count);
        tile.append(canvas, name);
        log.append(tile);
    }
    for (const sheet of ALL_BOSS_SHEETS) bossArt?.load(sheet);
    return log;
}
function renderBossLog(runtime, profile, bossArt) {
    const log = buildBossLog(bossArt);
    const counts = runtime.bossRecords.profiles[profile];
    for (const tile of log.children) {
        const info = KINDS[Number(tile.dataset.kind)],
            count = counts[info.id] || 0;
        const canvas = tile.querySelector('canvas');
        if (canvas.dataset.drawn !== 'yes' && bossArt?.icon(Number(tile.dataset.kind), canvas))
            canvas.dataset.drawn = 'yes';
        const state = count ? 'beaten' : 'unseen';
        if (tile.dataset.state !== state) tile.dataset.state = state;
        const [label, number] = tile.querySelectorAll('figcaption > *');
        const wave = info.mini
            ? 3 + 5 * (Number(tile.dataset.kind) - 6)
            : 5 + 5 * Number(tile.dataset.kind);
        const name = count ? info.name : `Wave ${wave}`,
            tally = count ? `×${count}` : info.mini ? 'mini' : 'boss';
        if (label.textContent !== name) label.textContent = name;
        if (number.textContent !== tally) number.textContent = tally;
    }
}

export function renderRecordsScreen({
    runtime,
    resetRecordsArmed,
    resetProfile,
    disarmRecordsReset,
    update,
    bossArt,
    achievements,
}) {
    wireChips();
    const recordProfile = Number(element('recordsProfile').value);
    if (resetRecordsArmed && resetProfile !== recordProfile) disarmRecordsReset();
    const mode = element('recordsMode').value;
    const campaign = mode === 'campaign';
    const lan = mode.startsWith('lan');
    const coOp = mode.startsWith('coop') || lan;
    element('recordsType').disabled = coOp || campaign;
    if ((coOp || campaign) && element('recordsType').value !== 'normal')
        element('recordsType').value = 'normal';
    syncChips();
    setHidden(element('recordsCampaign'), !campaign);
    setHidden(element('recordsGrid'), campaign);
    if (campaign) renderCampaign(runtime, recordProfile, update);
    const prestigeWrap = document.getElementById('recordsPrestigeWrap');
    const prestigeSelect = document.getElementById('recordsPrestige');
    const boardKey = lan
        ? mode === 'lan-on'
            ? 'lanOn'
            : 'lanOff'
        : coOp
          ? mode === 'coop-on'
              ? 'coopOn'
              : 'coopOff'
          : 'solo';
    const maxUnlocked = runtime.campaign?.maxStartPrestige(recordProfile) ?? 0;
    const recordedLevels = runtime.prestigeBoards?.levels(boardKey) ?? [];
    const maxBoardPrestige = Math.max(maxUnlocked, ...recordedLevels, 0);
    let selectedPrestige = 0;
    if (prestigeWrap && prestigeSelect) {
        const showPicker = !campaign && !lan && maxBoardPrestige >= 1;
        setHidden(prestigeWrap, !showPicker);
        const wanted = maxBoardPrestige + 1;
        if (prestigeSelect.options.length !== wanted) {
            const prev = prestigeSelect.value;
            prestigeSelect.replaceChildren();
            for (let p = 0; p <= maxBoardPrestige; p++) {
                const opt = document.createElement('option');
                opt.value = String(p);
                opt.textContent = p === 0 ? 'Prestige 0' : `Prestige ${p}`;
                prestigeSelect.append(opt);
            }
            if (prev && Number(prev) <= maxBoardPrestige) prestigeSelect.value = prev;
        }
        selectedPrestige = showPicker ? Math.max(0, Number(prestigeSelect.value) || 0) : 0;
    }
    const recordRules = {
        mode: lan ? 'lan' : coOp ? 'co-op' : 'solo',
        friendlyFire: mode === 'coop-on' || mode === 'lan-on',
        practice: !coOp && element('recordsType').value === 'practice',
        startPrestige: selectedPrestige,
    };
    const boardSuffix = selectedPrestige > 0 ? ` · from P${selectedPrestige}` : '';
    update(
        element('leaderboardContext'),
        (lan
            ? 'LAN team initials board'
            : coOp
              ? 'Team initials board'
              : 'Initials board · Endless solo, normal runs') + boardSuffix,
    );
    if (selectedPrestige > 0 && runtime.prestigeBoards) {
        renderLeaderboard(
            element('leaderboard'),
            runtime.prestigeBoards.entries(boardKey, selectedPrestige),
        );
        update(element('leaderboardStatus'), runtime.prestigeBoards.status);
    } else if (lan && runtime.lanLeaderboard) {
        const board = runtime.lanLeaderboard(recordRules.friendlyFire);
        renderLeaderboard(element('leaderboard'), board.entries);
        update(element('leaderboardStatus'), board.status);
    } else if (coOp) {
        const board = runtime.teamLeaderboard(recordRules.friendlyFire);
        renderLeaderboard(element('leaderboard'), board.entries);
        update(element('leaderboardStatus'), board.status);
    }
    const best = runtime.records.get(recordProfile, recordRules);
    update(
        element('recordsScope'),
        `Player ${recordProfile + 1} · ${lan ? 'LAN co-op' : coOp ? 'co-op' : 'solo'} · ${recordRules.practice ? 'practice' : 'normal'}${coOp ? ` · friendly fire ${recordRules.friendlyFire ? 'on' : 'off'}` : ''}${boardSuffix}`,
    );
    const highestP = runtime.campaign?.highestPrestige(recordProfile) ?? 0;
    const clearedP = runtime.campaign?.clearedPrestige(recordProfile) ?? 0;
    const metrics = element('recordsValues'),
        signature = JSON.stringify({ best, highestP, clearedP });
    if (metrics.dataset.signature !== signature) {
        metrics.dataset.signature = signature;
        metrics.replaceChildren();
        if (!best) {
            const empty = document.createElement('div');
            empty.className = 'empty-record';
            const title = document.createElement('dt'),
                body = document.createElement('dd');
            title.textContent = 'No completed runs yet';
            body.textContent = 'Finish a run to set your first personal bests.';
            empty.append(title, body);
            metrics.append(empty);
        } else
            for (const [label, value] of [
                ['Score', best.score],
                ['Highest wave', formatWave(best.wave, { short: true })],
                ['Peak CPS', best.peakCps],
                ['Longest chain', best.longestChain],
                ['Highest prestige', `P${highestP}`],
                ['Cleared prestige', `P${clearedP}`],
            ]) {
                const cell = document.createElement('div'),
                    dt = document.createElement('dt'),
                    dd = document.createElement('dd');
                dt.textContent = label;
                dd.textContent = Number(value).toLocaleString('en-US');
                cell.append(dt, dd);
                metrics.append(cell);
            }
    }
    element('retryRecords').hidden = !runtime.records.status.startsWith('Could not save');
    if (!coOp) update(element('leaderboardStatus'), runtime.scoreStatus);
    update(
        element('recordsAccuracy'),
        best?.accuracy
            ? `Best accuracy ${accuracyText(best.accuracy.hits, best.accuracy.shots)}`
            : 'Best accuracy: needs a run with at least 50 shots',
    );
    renderBossLog(runtime, recordProfile, bossArt);
    update(element('recordsBosses'), runtime.bossRecords.text(recordProfile));
    if (achievements) renderAchievements(achievements, recordProfile, update);
    if (!resetRecordsArmed) update(element('recordsStatus'), runtime.records.status);
}

function renderAchievements(store, profile, update) {
    const grid = document.getElementById('recordsAchievements');
    const summary = document.getElementById('recordsAchievementsSummary');
    if (!grid) return;
    const data = store.profile(profile);
    const total = VALID_UNLOCK_KEYS.size;
    const earnedTotal = Object.keys(data.earned).length;
    if (summary) update(summary, `Player ${profile + 1} · ${earnedTotal} of ${total} unlocked`);
    const sig = JSON.stringify([profile, data]);
    if (grid.dataset.signature === sig) return;
    grid.dataset.signature = sig;
    grid.replaceChildren();
    for (const def of ACHIEVEMENTS) {
        const tiers = def.tiers;
        const earnedTiers = tiers
            ? tiers.filter((_, i) => Boolean(data.earned[tierKey(def.id, i)])).length
            : data.earned[def.id]
              ? 1
              : 0;
        const isEarned = earnedTiers > 0;
        const maxTiers = tiers ? tiers.length : 1;
        const date = tiers
            ? data.earned[tierKey(def.id, Math.max(0, earnedTiers - 1))]
            : data.earned[def.id];
        const card = document.createElement('article');
        card.className = 'ach-tile';
        card.dataset.state = isEarned ? (earnedTiers >= maxTiers ? 'maxed' : 'earned') : 'locked';
        const iconIdx = isEarned ? (ACHIEVEMENT_CATEGORIES[def.category]?.icon ?? 0) : 6;
        const icon = document.createElement('span');
        icon.className = 'ach-icon';
        icon.style.setProperty('--ach-i', String(iconIdx));
        icon.setAttribute('aria-hidden', 'true');
        const body = document.createElement('div');
        body.className = 'ach-body';
        const title = document.createElement('b');
        title.textContent = def.hidden && !isEarned ? '???' : def.name;
        const desc = document.createElement('p');
        desc.textContent = def.hidden && !isEarned ? 'Hidden achievement' : def.desc;
        const meta = document.createElement('small');
        if (tiers) {
            const count = data.counters[def.counter] || 0;
            const nextTarget = tiers[Math.min(earnedTiers, tiers.length - 1)];
            const prog =
                earnedTiers >= tiers.length
                    ? `Complete · ${date.slice(0, 10)}`
                    : `${count.toLocaleString('en-US')} / ${nextTarget.toLocaleString('en-US')}`;
            meta.textContent = `${earnedTiers}/${tiers.length} · ${prog}`;
        } else {
            meta.textContent = isEarned ? date.slice(0, 10) : 'Locked';
        }
        body.append(title, desc, meta);
        card.append(icon, body);
        grid.append(card);
    }
}

// The Campaign tab: one row per level for the chosen profile, with the stars as three marks.
function renderCampaign(runtime, profile, update) {
    const progress = runtime.campaign;
    const stars = progress.totalStars(profile);
    update(
        element('campaignSummary'),
        `Player ${profile + 1} · ${stars} of ${LEVELS.length * 3} stars · ${STAR_NAMES.join(', ')}.${
            progress.endlessOpen(profile) ? ' Endless is open.' : ''
        }`,
    );
    const rows = element('campaignRows');
    const signature = JSON.stringify([profile, progress.profiles[profile === 1 ? 1 : 0]]);
    if (rows.dataset.signature === signature) return;
    rows.dataset.signature = signature;
    rows.replaceChildren();
    for (const info of LEVELS) {
        const best = progress.best(profile, info.level),
            open = progress.isOpen(profile, info.level);
        const tr = document.createElement('tr');
        const cell = (text) => {
            const td = document.createElement('td');
            td.textContent = text;
            tr.append(td);
            return td;
        };
        cell(`${actLevel(info.level)}: ${info.region.name}`);
        const marks = cell(
            best
                ? STAR_BITS.map((bit) => (best.stars & bit ? '★' : '☆')).join('')
                : open
                  ? '—'
                  : 'Locked',
        );
        marks.setAttribute(
            'aria-label',
            `${STAR_BITS.filter((bit) => best?.stars & bit).length} of 3 stars`,
        );
        cell(best?.bestMs ? clock(best.bestMs) : '—');
        cell(clock(info.parMs));
        cell(best ? best.bestScore.toLocaleString('en-US') : '—');
        rows.append(tr);
    }
}
