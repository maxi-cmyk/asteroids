#pragma once
// The table of fights, indexed by BossKind: six bosses, then their six minis.

static const BossOps BOSS_OPS[BK_COUNT] = {
        OPS_SENTINEL,
        OPS_RINGWARDEN,
        OPS_CINDERFORGE,
        OPS_BASTION,
        OPS_TIDECALLER,
        OPS_WARDEN,
        OPS_PICKET,
        OPS_SHARDLING,
        OPS_CINDERLING,
        OPS_GUNNERY,
        OPS_MOONJELLY,
        OPS_LENSIMP,
        OPS_SYZYGY,
        OPS_PUPPETEER,
        OPS_RECKONER,
        OPS_IRONCLAD,
        OPS_UMBRA,
        OPS_ARBITER,
        OPS_BINARY,
        OPS_MUSICBOX,
        OPS_SCARAB,
        OPS_BITWING,
        OPS_SHADE,
        OPS_BAILIFF,
};
static const BossOps& bs_ops_for(unsigned kind) {
    return BOSS_OPS[kind % BK_COUNT];
}
static const BossOps& bs_ops() {
    return bs_ops_for(boss.kind);
}
