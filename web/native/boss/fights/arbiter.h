#pragma once
// Act 2 boss 6: the Arbiter, a gold titan with a floating three-faced head (the
// final boss of Act 2), and its mini, the Bailiff. Design: nextSteps.md C3.2;
// the look is the approved storyboard (web/dev/arbiter-storyboard.html). Each
// lives in its own files; this joins them up.
#include "arbiter/data.h"
#include "arbiter/walk.h"
#include "arbiter/summons.h"
#include "arbiter/own.h"
#include "arbiter/jurors.h"
#include "arbiter/split.h"
#include "arbiter/fight.h"
#include "bailiff.h"

static const BossOps OPS_ARBITER = {
        ARB_RAIL_X,
        156,
        3,
        3,
        {65, 35},
        {720, 540, 400},
        bs_arbiter_begin,
        bs_arbiter_update,
        bs_arbiter_pick,
        bs_arbiter_run,
        bs_arbiter_circles,
        bs_arbiter_body,
        bs_arbiter_phase,
        bs_arbiter_soak,
        bs_arbiter_hit,
};
