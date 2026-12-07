export const GROUPS = [
    'sentinel',
    'ringwarden',
    'cinderforge',
    'bastion',
    'tidecaller',
    'warden',
    'arbiter',
];
// Six bosses, then their six minis in the same order (Act 1 0..11, Act 2 12..23).
// Act 2 bosses borrow the Act 1 group in the same slot, except those with a book of their own
// (the Arbiter, with its mini the Bailiff a fifth higher).
const OWN = { 17: 'arbiter', 23: 'arbiter' };
export const groupOf = (kind) => OWN[kind] ?? GROUPS[kind % 6];
export const isMini = (kind) => (kind >= 6 && kind < 12) || kind >= 18;
