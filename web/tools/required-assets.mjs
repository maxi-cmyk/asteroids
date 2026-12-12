// Files the shipped page cannot work without but that are easy to lose (a gitignored folder, a
// generator nobody ran). The build refuses to package without them.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export const REQUIRED_ASSETS = [
    'assets/weapons/icons.png',
    'assets/ui/upgrades.png',
    'assets/ui/achievements.png',
    'assets/rocks.png',
    'assets/rocks.json',
    'assets/vfx.png',
    'assets/vfx.json',
    'assets/vfx/emp-blast.png',
    'assets/vfx/emp-blast.json',
    'assets/vfx/vfxsmith.json',
    'assets/vfx/homing-missile.png',
    'assets/vfx/rocket.png',
    'assets/vfx/star-fall.png',
    'assets/vfx/fireball.png',
    'assets/vfx/black-hole.png',
    'assets/vfx/void-orb.png',
    'assets/vfx/arcane-beam.png',
    'assets/bosses/act2-frontier.png',
    'assets/bosses/act2-frontier.json',
    'assets/bosses/act2-violet.png',
    'assets/bosses/act2-violet.json',
    'assets/bosses/act2-ember.png',
    'assets/bosses/act2-ember.json',
    'assets/bosses/act2-ruins.png',
    'assets/bosses/act2-ruins.json',
    'assets/bosses/act2-lunar.png',
    'assets/bosses/act2-lunar.json',
    'assets/bosses/act2-rift.png',
    'assets/bosses/act2-rift.json',
    'assets/soundtracks/tauri.mp3',
    'assets/soundtracks/veil.mp3',
    'assets/soundtracks/mystic.mp3',
    'assets/soundtracks/crab.mp3',
    'assets/soundtracks/lagoon.mp3',
    'assets/soundtracks/einstein.mp3',
    'assets/soundtracks/boss_syzygy.mp3',
    'assets/soundtracks/boss_puppeteer.mp3',
    'assets/soundtracks/boss_reckoner.mp3',
    'assets/soundtracks/boss_ironclad.mp3',
    'assets/soundtracks/boss_umbra.mp3',
    'assets/soundtracks/boss_arbiter.mp3',
];

export function assertRequiredAssets(root) {
    const missing = REQUIRED_ASSETS.filter((file) => !existsSync(join(root, file)));
    if (missing.length) throw new Error(`Required assets missing: ${missing.join(', ')}`);
}
