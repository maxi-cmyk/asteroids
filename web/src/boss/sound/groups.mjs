export const GROUPS = ['sentinel', 'ringwarden', 'cinderforge', 'bastion', 'tidecaller', 'warden'];
// Six bosses, then their six minis in the same order (Act 1 0..11, Act 2 12..23).
export const groupOf = (kind) => GROUPS[kind % 6];
export const isMini = (kind) => (kind >= 6 && kind < 12) || kind >= 18;
