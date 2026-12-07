#pragma once
// The Arbiter's ids, constants and body geometry (nextSteps.md C3.2; the look
// is the approved storyboard, web/dev/arbiter-storyboard/).
// ================================================================ THE ARBITER
// A gold titan that walks a rail at the right of the field in weighted steps,
// with a floating three-faced head (no neck) that turns and spins on its own.
// Only the mask facing you can be hurt: Wrath takes more, Law takes normal,
// Mercy takes nothing and adds contempt. The chest singularity is its moving
// weak point: with each attack it surfaces at the part that attack comes from
// (the chest, the gavel wrist, the heavy pan, the halo hub), twitches, opens
// for a few seconds and slows the titan; shut, only the laser reaches it.
//
// Positions: boss.x, boss.y is the pelvis. Every point below is from there, in
// screen pixels, matching the storyboard rig.
enum {
    AUX_ARB_FACE = 0,     // the mask at the front: 0 Wrath, 1 Law, 2 Mercy
    AUX_ARB_SPLIT = 1,    // 1 in phase 3 (three floating heads)
    AUX_ARB_CONTEMPT = 2, // contempt pips 0..3 (shooting Mercy fills them)
    AUX_ARB_TILT = 3,     // -1..+1 scales tilt
    AUX_ARB_PULL = 4,     // 1 while the scales pull
    AUX_ARB_YAW = 5,      // the head carousel's angle (radians)
    AUX_ARB_CONVICT = 6,  // 1 during the 2x Conviction window
    AUX_ARB_VERDICT = 7,  // 1 during the final verdict
    AUX_ARB_WEAK = 8,     // > 0 open (time left 1..0), < 0 the tell (-0..-1)
    AUX_ARB_WEAK_X = 9,   // where the singularity is
    AUX_ARB_WEAK_Y = 10,
    AUX_ARB_WEAK_AT = 11, // ARB_AT_*: the part it has surfaced at
    AUX_ARB_GAVEL = 12,   // the gavel arm: 0 raised .. 1 struck down
    AUX_ARB_WALK = 13,    // walk phase (radians), advances with each step
    AUX_ARB_MOVE = 14,    // AM_*: what the titan is doing, for the renderer
    AUX_ARB_GATHER = 15   // ARB_AT_* + 1 of an emitter gathering light (0 none)
};
// The Bailiff (its own file) keeps its own slots.
enum {
    AUX_BAIL_WRATH = 5 // 0 calm (hurtable), 1 wrath (deflects)
};

// What the titan does between attacks (nextSteps.md C3.2.1): chosen from where
// you are, never the same move twice running.
enum {
    AM_HOLD,
    AM_ROW,  // a step to your row
    AM_AWAY, // a step away from it
    AM_LEAN, // leans in 30 px for 2 s
    AM_COUNT,
    AM_RISE = AM_COUNT // lifts out of the top to call a juror (not chosen)
};
static const float ARB_RISE_Y = 100; // the pelvis when risen: the crown leaves the top

// The rail (pelvis): x 370..430 (leaning in, 340), y 128..184 keeps the crown
// and the feet on screen.
static const float ARB_RAIL_X = 404, ARB_RAIL_X0 = 370, ARB_RAIL_X1 = 430,
                   ARB_RAIL_Y0 = 128, ARB_RAIL_Y1 = 184, ARB_LEAN = 30;
// Weighted steps: about 1 s each, slower while the weak point is open.
static const unsigned long ARB_STEP_MS = 1000, ARB_LEAN_MS = 2000;
static const float ARB_SLOW = .6f;

// Body points from the pelvis (the storyboard rig, standing).
static const float ARB_HEAD[2] = {0, -90};       // the head (halo hub)
static const float ARB_CHEST[2] = {-6, -40};     // the singularity at rest
static const float ARB_WRIST_UP[2] = {43, -91};  // gavel wrist, raised
static const float ARB_WRIST_DOWN[2] = {8, -30}; // gavel wrist, struck
static const float ARB_PAN[2] = {-62, 14};       // the heavy (low) pan
static const float ARB_MASK_ARC = 14; // px: how far the masks sit off centre

// Where the weak point surfaces.
enum {
    ARB_AT_CHEST,
    ARB_AT_WRIST,
    ARB_AT_PAN,
    ARB_AT_HALO
};
static const unsigned long ARB_TELL_MS = 600;
// For each attack: where the singularity surfaces, `at` ms in, open for
// `open` ms (nextSteps.md C3.2.2: 2.2-3 s).
struct ArbWeak {
    int atk;
    uint8_t where;
    uint16_t at, open;
};
static const ArbWeak ARB_WEAK[] = {{AR_STRIKE, ARB_AT_WRIST, 600, 2600},
                                   {AR_VOLLEY, ARB_AT_CHEST, 600, 2600},
                                   {AR_WEIGH, ARB_AT_PAN, 900, 3000},
                                   {AR_SPOKES, ARB_AT_HALO, 600, 2600},
                                   {AR_LINES, ARB_AT_CHEST, 600, 2400}};

// Contempt: three pips; full, two wax seals circle the titan.
static const float ARB_CONTEMPT_FULL = 3;
static const unsigned long ARB_CONVICT_MS = 3000;
