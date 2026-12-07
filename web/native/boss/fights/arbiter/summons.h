#pragma once
// The final verdict's trigger and the wax seals that full contempt brings
// (the jurors are in jurors.h).

static bool bs_arb_is_verdict() {
    if (boss.aux[AUX_ARB_VERDICT] > 0.5f) return true;
    return boss.health * 100 <= boss.maximum * 15;
}

static void bs_arb_clear_seals() {
    for (unsigned i = 6; i < 8; i++) boss.parts[i].exists = false;
}

static void bs_arb_spawn_seals() {
    for (unsigned i = 0; i < 2; i++) {
        BossPart& s = boss.parts[6 + i];
        s = {};
        s.exists = true;
        s.kind = PK_STAR;
        s.slot = i;
        s.r = 15;
        s.hp = 3;
        s.hp_max = 3;
        s.u = 3.0f;
    }
}

