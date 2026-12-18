import { S, enteredInitials, leaderboardEntries } from '../../runtime/scene-layout.mjs';
import { WIDTH, HEIGHT, COLOUR } from '../constants.mjs';
import { ROCK_KINDS, P2_COMBINED_LINE, rockTypeByKind, waveLabel } from '../rocks-data.mjs';

// The full-canvas screens the engine itself can show: the title card, the score summary
// (game over, or top five with initials entry) and the pre-flight countdown.
export class TitleScreen {
    draw({ px, scene }) {
        px.sprite('ship', WIDTH / 2 - 12, 53, 1);
        px.text('ASTEROIDS', WIDTH / 2, 91, COLOUR.ink, 3, 'center');
        px.text('PRESS FIRE TO START', WIDTH / 2, 139, COLOUR.cyan, 1, 'center');
        const [top] = leaderboardEntries(scene);
        const leader = top ? `${top.initials}  ${top.score}` : '---  0';
        px.text(`BEST  ${leader}`, WIDTH / 2, 169, COLOUR.muted, 1, 'center');
        px.text('MOVE  /  SHOOT  /  SURVIVE', WIDTH / 2, 223, COLOUR.muted, 1, 'center');
    }
}

export class SummaryScreen {
    draw({ px, ctx, scene }) {
        px.text(
            scene[S.STATE] === 5 ? 'TOP FIVE!' : 'GAME OVER',
            WIDTH / 2,
            29,
            COLOUR.ink,
            2,
            'center',
        );
        px.text(
            `SCORE ${scene[S.FINAL_SCORE]}${scene[S.FINAL_SCORE] > scene[S.RUN_PRIOR_BEST] ? ' / NEW BEST' : ''}`,
            WIDTH / 2,
            54,
            COLOUR.amber,
            1,
            'center',
        );
        px.text(
            `${waveLabel(scene, undefined, { ascii: true })} / ${Math.floor(scene[S.GAME_MS] / 1000)}s / ${scene[S.RUN_DESTROYED]} KILLS / x${scene[S.RUN_BEST_MULTIPLIER]}`,
            WIDTH / 2,
            70,
            COLOUR.muted,
            1,
            'center',
        );
        if (scene[S.STATE] === 5) this.entry(px, ctx, scene);
        else this.board(px, scene);
    }
    entry(px, ctx, scene) {
        px.text(enteredInitials(scene), WIDTH / 2, 96, COLOUR.ink, 3, 'center');
        const x = WIDTH / 2 - 27 + scene[S.SELECTED_INITIAL] * 18;
        ctx.fillStyle = COLOUR.cyan;
        ctx.fillRect(x, 122, 15, 2);
        px.text('UP/DOWN: LETTER   LEFT/RIGHT: SLOT', WIDTH / 2, 151, COLOUR.muted, 1, 'center');
        px.text(
            scene[S.SAVE_FAILED] ? 'SAVE FAILED - PRESS FIRE TO RETRY' : 'PRESS FIRE TO SAVE',
            WIDTH / 2,
            181,
            scene[S.SAVE_FAILED] ? COLOUR.hot : COLOUR.cyan,
            1,
            'center',
        );
    }
    board(px, scene) {
        const board = leaderboardEntries(scene);
        for (let i = 0; i < 5; i++) {
            const initials = board[i] ? board[i].initials : '---';
            const score = board[i] ? String(board[i].score).padStart(6, ' ') : '     -';
            px.text(
                `${i + 1}  ${initials}   ${score}`,
                WIDTH / 2,
                92 + i * 20,
                i === scene[S.SAVED_RANK] ? COLOUR.cyan : COLOUR.muted,
                1,
                'center',
            );
        }
        px.text('RELEASE FIRE, THEN PRESS TO RETRY', WIDTH / 2, 219, COLOUR.cyan, 1, 'center');
    }
}

export class Countdown {
    draw({ ctx, px, scene, reduced }) {
        const age = scene[S.STATE_AGE_MS];
        const step = Math.floor(age / 500);
        const lt = (age % 500) / 500;
        const count = 3 - step;
        const go = count <= 0;
        const label = go ? 'GO!' : String(count);
        const cx = WIDTH / 2,
            cy = 127;
        if (!reduced && lt < 0.72) {
            const rt = lt / 0.72;
            const r = 10 + rt * 44;
            const steps = 40;
            ctx.save();
            ctx.globalAlpha = 1 - rt;
            ctx.fillStyle = go ? COLOUR.amber : COLOUR.cyan;
            for (let i = 0; i < steps; i++) {
                const a = (i / steps) * Math.PI * 2;
                ctx.fillRect(
                    Math.round(cx + Math.cos(a) * r),
                    Math.round(cy + Math.sin(a) * r),
                    2,
                    2,
                );
            }
            ctx.restore();
        }
        const scale = !reduced && lt < 0.2 ? 5 : 4;
        const y = Math.round(cy - scale * 4);
        const colour = lt < 0.14 ? COLOUR.ink : go ? COLOUR.amber : COLOUR.cyan;
        px.text(label, cx + 2, y + 2, '#1a0c2c', scale, 'center');
        px.text(label, cx, y, colour, scale, 'center');
    }
}

// Prestige intro card & P1 per-region rock introduction overlay (nextSteps.md C2.4).
// 0–5 s: "PRESTIGE N" title card alone. Then ~2.5 s: animated rock preview + 6-word line.
// On P1 regions 2–6: brief ~2.5 s rock intro card directly (num === 0).
export class PrestigeCardLayer {
    #previewSprite(kind, time, reduced) {
        const step = reduced ? 0 : Math.floor(time / 220);
        switch (kind) {
            case ROCK_KINDS.COMET:
                return { name: `c2-comet-${step % 3}`, ox: -20, oy: -10 };
            case ROCK_KINDS.MISSILE:
                return { name: `c2-missile-${step % 2 === 0 ? 'a' : 'b'}-8`, ox: -14, oy: -14 };
            case ROCK_KINDS.CLUSTER:
                return { name: `c2-cluster-${step % 8}`, ox: -18, oy: -18 };
            case ROCK_KINDS.IRON:
                return { name: `c2-iron-${3 - (step % 3)}-${step % 8}`, ox: -18, oy: -18 };
            case ROCK_KINDS.MINE:
                return { name: `c2-mine-${step % 4}`, ox: -16, oy: -16 };
            case ROCK_KINDS.MAGNET:
                return { name: `c2-magnet-${step % 8}`, ox: -19, oy: -19 };
            case ROCK_KINDS.SWARM:
                return { name: `c2-swarm-${step % 2}`, ox: -7, oy: -6 };
            case ROCK_KINDS.PHASE:
                return {
                    name: step % 2 === 0 ? 'c2-phase-solid-0' : 'c2-phase-ghost-0',
                    ox: -16,
                    oy: -16,
                };
            default:
                return null;
        }
    }
    draw({ ctx, px, scene, players, time, reduced }) {
        const ms = scene[S.PRESTIGE_CARD_MS];
        if (!ms) {
            this.#drawUpgradeCard(ctx, px, scene, players);
            return;
        }
        const num = scene[S.PRESTIGE_CARD_NUM] | 0;
        const kind = scene[S.PRESTIGE_CARD_KIND] | 0;
        const titlePhase = num > 0 && ms < 5000;

        ctx.fillStyle = 'rgba(8, 15, 25, 0.78)';
        ctx.fillRect(0, HEIGHT / 2 - 48, WIDTH, 96);
        ctx.fillStyle = COLOUR.amber;
        ctx.fillRect(0, HEIGHT / 2 - 48, WIDTH, 1);
        ctx.fillRect(0, HEIGHT / 2 + 47, WIDTH, 1);

        if (titlePhase) {
            px.text(`PRESTIGE ${num}`, WIDTH / 2, HEIGHT / 2 - 12, COLOUR.amber, 3, 'center');
            return;
        }
        if (kind === 9) {
            // Prestige 2: Swarm & Phase rock together
            const swarm = this.#previewSprite(ROCK_KINDS.SWARM, time, reduced);
            const phase = this.#previewSprite(ROCK_KINDS.PHASE, time, reduced);
            const drift = reduced ? 0 : Math.round(Math.sin(time / 240) * 5);
            if (swarm) {
                px.sprite(
                    swarm.name,
                    WIDTH / 2 - 58 + swarm.ox + drift,
                    HEIGHT / 2 - 14 + swarm.oy,
                );
                px.sprite(
                    swarm.name,
                    WIDTH / 2 - 42 + swarm.ox + drift,
                    HEIGHT / 2 - 22 + swarm.oy,
                );
                px.sprite(swarm.name, WIDTH / 2 - 42 + swarm.ox + drift, HEIGHT / 2 - 6 + swarm.oy);
            }
            if (phase) px.sprite(phase.name, WIDTH / 2 + 46 + phase.ox, HEIGHT / 2 - 14 + phase.oy);
            px.text('SWARM & PHASE ROCK', WIDTH / 2, HEIGHT / 2 - 40, COLOUR.cyan, 1, 'center');
            px.text(
                P2_COMBINED_LINE.toUpperCase(),
                WIDTH / 2,
                HEIGHT / 2 + 16,
                COLOUR.ink,
                1,
                'center',
            );
            px.text(
                'PRESS FIRE TO CONTINUE',
                WIDTH / 2,
                HEIGHT / 2 + 32,
                COLOUR.muted,
                1,
                'center',
            );
            return;
        }
        const info = rockTypeByKind(kind);
        if (!info) return;
        const spr = this.#previewSprite(kind, time, reduced);
        const drift = reduced ? 0 : Math.round(Math.sin(time / 220) * 6);
        if (spr) px.sprite(spr.name, WIDTH / 2 + spr.ox + drift, HEIGHT / 2 - 12 + spr.oy);
        px.text(info.name.toUpperCase(), WIDTH / 2, HEIGHT / 2 - 40, COLOUR.cyan, 1, 'center');
        px.text(info.line.toUpperCase(), WIDTH / 2, HEIGHT / 2 + 16, COLOUR.ink, 1, 'center');
        px.text('PRESS FIRE TO CONTINUE', WIDTH / 2, HEIGHT / 2 + 32, COLOUR.muted, 1, 'center');
    }
    #drawUpgradeCard(ctx, px, scene, players) {
        const scenes = players?.length ? players.map((p) => p.scene) : [scene];
        const active = scenes.find((s) => s[S.UPG_CARD_MS] > 0 && s[S.UPG_CARD_KIND] > 0);
        if (!active) return;
        const kind = active[S.UPG_CARD_KIND] | 0;
        const left = active[S.UPG_CARD_MS];
        const CARDS = [
            null,
            {
                title: 'WINGMAN',
                line: 'ESCORT FIRES PRIMARY, ABSORBS ONE HIT',
                colour: COLOUR.cyan,
            },
            {
                title: 'OVERCLOCK',
                line: 'FASTER SECONDARY CHARGE AND COOLDOWN',
                colour: COLOUR.amber,
            },
            {
                title: 'ANCHOR',
                line: 'DEATH HALVES MULTIPLIER INSTEAD OF RESET',
                colour: '#78e8a8',
            },
        ];
        const card = CARDS[kind];
        if (!card) return;
        const alpha = Math.min(1, left / 350, (2800 - left + 120) / 220);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillStyle = 'rgba(8, 15, 25, 0.84)';
        ctx.fillRect(WIDTH / 2 - 140, 44, 280, 30);
        ctx.fillStyle = card.colour;
        ctx.fillRect(WIDTH / 2 - 140, 44, 280, 1);
        ctx.fillRect(WIDTH / 2 - 140, 73, 280, 1);
        px.text(card.title, WIDTH / 2, 50, card.colour, 1, 'center');
        px.text(card.line, WIDTH / 2, 62, COLOUR.ink, 1, 'center');
        ctx.restore();
    }
}
