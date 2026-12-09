// Players see levels by act and place in it: level 7 is Act 2 Level 1. Kept import-free so the
// HUD, results, records and the roadmap can all share it without import cycles.
export const LEVELS_PER_ACT = 6;

export const actOf = (level) => Math.floor((level - 1) / LEVELS_PER_ACT) + 1;
export const levelInAct = (level) => ((level - 1) % LEVELS_PER_ACT) + 1;
export const actLevel = (level) => `Act ${actOf(level)} Level ${levelInAct(level)}`;
