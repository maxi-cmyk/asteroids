#pragma once
// Boss framework constants and identifiers. Assembled by ../core.h.

static const unsigned long BOSS_ENTRANCE_MS = 1400;
static const unsigned long BOSS_RECOVERY_MS = 1200;
static const float BOSS_PI = 3.14159265f;
static const unsigned BOSS_SHOTS = 48;
static const unsigned BOSS_HAZARDS = 16;
static const unsigned BOSS_LETHAL_CAP = 6;
static const unsigned BOSS_PARTS = 32;
static const unsigned BOSS_CIRCLES = 112;

enum BossKind : uint8_t {
    BK_SENTINEL,
    BK_RINGWARDEN,
    BK_CINDERFORGE,
    BK_BASTION,
    BK_TIDECALLER,
    BK_WARDEN,
    BK_PICKET,
    BK_SHARDLING,
    BK_CINDERLING,
    BK_GUNNERY,
    BK_MOONJELLY,
    BK_LENSIMP,
    // Act 2 bosses (12..17) and their six minis (18..23)
    BK_SYZYGY,
    BK_PUPPETEER,
    BK_RECKONER,
    BK_IRONCLAD,
    BK_UMBRA,
    BK_ARBITER,
    BK_BINARY,
    BK_MUSICBOX,
    BK_SCARAB,
    BK_BITWING,
    BK_SHADE,
    BK_BAILIFF,
    BK_COUNT
};
static inline bool bs_is_mini(unsigned kind) {
    return (kind >= BK_PICKET && kind < BK_SYZYGY) || kind >= BK_BINARY;
}
static inline bool bs_is_act2(unsigned kind) {
    return kind >= BK_SYZYGY;
}
enum ShotFamily : uint8_t {
    SF_NEEDLE,
    SF_SHARD,
    SF_BOLT,
    SF_SINE,
    SF_PELLET,
    SF_MISSILE,
    SF_MINE,
    SF_LOB,
    SF_SPORE,
    SF_EMBER,
    SF_CURVE,
    SF_FAST,
    SF_FIREBALL, // slow, shootable (pops harmlessly); splits into five embers
                 // when its life ends
    SF_NOVA,  // flies to (bx, by) and holds; bursts into `amp` sparks when its
              // life ends
    SF_SUN,   // a small sun shed from Leo's mane
    SF_METEOR, // falls on a curve (turn per tick), like SF_CURVE
    SF_COIN,   // the Arbiter's coin purse: bounces off the top and bottom
               // edges `amp` times
    SF_LETTER, // the oath book: spirals out from (bx, by); shootable, bursts
               // into two sparks when shot down
    SF_INK     // the quill's ink drop
};
enum HazardKind : uint8_t {
    HK_LANE,
    HK_POOL,
    HK_BEAM,
    HK_RING,
    HK_ARM, // lethal when live
    HK_TELL,
    HK_ARC,
    HK_AIM,
    HK_PULL, // warnings and forces
    HK_BURN  // scorched ground: burns whoever stands in it
};
enum PartKind : uint8_t {
    PK_BLADE,
    PK_PANEL,
    PK_HARD,
    PK_BUBBLE,
    PK_STAR,
    PK_ORB,
    PK_SIGN,  // a zodiac creature the Zodiarch threw (slot = sign 0..11)
    PK_TAIL,  // one of Ninefold's nine tails (slot = tail 0..8)
    PK_DECOY, // one of Ninefold's illusions
    PK_PLATE, // one of the Sentinel's plates (slot = plate 0..3)
    PK_ENGINE, // one of the Bastion's engines (slot 0 top, 1 bottom; state 1 dead)
    // Act 2 sub-targets (11..17)
    PK_BODY,   // Syzygy / Binary orbiting star body (slot 0 red, 1 blue, 2 white)
    PK_STRING, // Puppeteer glowing string (slot 0..4)
    PK_HAND,   // Puppeteer phase 2 hand (slot 0 left, 1 right)
    PK_ARMOUR, // Ironclad destructible armour plate (slot 0..5)
    PK_BIT,    // Ironclad / Bitwing orbiting funnel bit
    PK_HEAD,   // Arbiter phase 3 floating head (slot 0 wrath, 1 law, 2 mercy)
    PK_CRANK,  // Music Box brass crank
    PK_JUROR   // one of the Arbiter's ten jurors (slot = juror 0..9)
};
// BC_DEFLECT throws player shots and the laser back at whoever fired them.
enum CircleType : uint8_t {
    BC_CORE,
    BC_BLOCK,
    BC_PART,
    BC_SHOT,
    BC_DEFLECT
};
enum {
    SA_LANCE = 1,
    SA_FAN,
    SA_VOLLEY,
    SA_CROSS,
    SA_THROW, // the plate throw (P4.1)
    RA_BURST = 10,
    RA_PRISM,
    RA_HALO, // the halo lock (replaced the pick-off)
    RA_COLLAPSE,
    CA_LOB = 20,
    CA_JETS,
    CA_EMBER,
    CA_NOVA,
    CA_HAMMER,
    CA_BARRAGE,
    CA_GEYSER,
    CA_VENT,
    BA_CANNON = 30,
    BA_MISSILE,
    BA_RAM, // the ramming run (replaced the mines)
    BA_BROAD,
    TA_SINE = 40,
    TA_TENDRIL,
    TA_SPORE,
    TA_PULSE,
    TA_WALL,
    TA_RAIN,
    TA_WHIRL,
    WA_SPIRAL = 50,
    WA_CURVE,
    WA_ACCRETE,
    WA_PULL,
    WX_BURST,
    WX_JETS,
    WX_NOVA,
    WX_CLOAK,
    MA_BOLTS = 60,
    MA_SHARDS,
    MA_CURVE1,
    MA_BLINK,
    MA_SINE6,
    ZA_SIGN = 70, // + sign 0..11: the Zodiarch throws that sign (70 Aries .. 81
                  // Pisces)
    ZA_CONJ = 82,
    ZA_BREATH, // Great Conjunction (three signs at once), starfire breath
    ZA_EYES = 84,
    ZA_COILSPIT,
    ZA_NOVA,
    ZA_HOLE,
    ZA_METEOR,
    ZA_NET_RETIRED, // the dragon's own (P2.3, P3; 89 was the net)
    NA_COMETS = 90,
    NA_FOXFIRE,
    NA_ILLUSION,
    NA_BLINK,      // Ninefold
    ZA_LUNGE = 94, // the Zodiarch strikes down a warned lane (P3.2)
    NA_POUNCE = 95,
    NA_FLARE = 96, // Ninefold Phase 2/3 Ember Wastes attacks (S10.1)
    KA_LOB = 97,
    KA_DASH = 98,  // Kindle (Wave 13 Ember mini-boss, S10.2)
    SA_SWEEP = 99,
    SA_BURST = 100, // Solstice (Wave 28 Rift mini-boss, S10.3)
    // Act 2 bosses & minis (100..159)
    SY_PROMINENCE = 100,
    SY_NEEDLES,
    SY_PULSAR,
    SY_FLARE,
    SY_TETHER,
    SY_NOVA,
    SY_SHARDS,
    SY_WELL,
    SY_COMET,
    PU_MISSILES = 110,
    PU_BLADE,
    PU_KICK,
    PU_SPIN,
    PU_GRAB,
    PU_FLICK,
    PU_SLAM,
    PU_SNAP,
    PU_FLAIL,
    PU_JACK,
    RE_RAIN = 120,
    RE_PENDULUM,
    RE_ECHO,
    RE_SLOW,
    RE_FLIP,
    RE_SUNBALL,
    RE_WINGSPREAD,
    IR_RIFLE = 130,
    IR_MISSILES,
    IR_SHIELD,
    IR_FUNNELS,
    IR_DASH,
    IR_SWEEP,
    IR_POUND,
    UM_MIRROR = 140,
    UM_ECHO,
    UM_BEAM,
    UM_MINES,
    UM_SHIELD,
    AR_GAVEL = 150,
    AR_FURY,
    AR_CELL,
    AR_SENTENCE,
    AR_PARDON,
    AR_ABSOLUTION,
    AR_SCALES,
    // The Arbiter's own attacks (nextSteps.md C3.2.4)
    AR_STRIKE,  // gavel strike: a strike line, a shock ring, embers
    AR_VOLLEY,  // three-mask volley: Wrath fireballs, Law needles, Mercy curtain
    AR_WEIGH,   // scales weigh-in: a pull to the heavy pan and magnet rocks
    AR_SPOKES,  // halo spokes: three beams sweeping 20 degrees
    AR_LINES,   // sentence lanes: columns of words with one break, advancing
    // Phase 3, the heads' own (nextSteps.md C3.2.4)
    AR_CHARGE,  // Wrath dashes down a warned lane and back
    AR_FLAMES,  // Wrath: three flame lanes from the right edge
    AR_LAWCELL, // Law frames your row in two beams
    AR_LAWBEAM, // Law sweeps a beam across you
    AR_CURTAIN, // Mercy: two slow curtains with gaps
    AR_STAMP,   // the final verdict: wax seals stamp down at warned squares
    // Calling one juror by name (the guide, the attack gallery and tests; the
    // fight wakes them on its own timer): AR_JUROR + juror 0..9.
    AR_JUROR = 170
};

