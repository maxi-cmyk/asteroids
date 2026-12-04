#pragma once
#include "../../contracts.h"
namespace loadout {
class MineRackSecondary {
    public:
    static void fire(WeaponContext& c) {
        for (int i = -1; i <= 1; i++) {
            ShotSpec a;
            a.kind = MINE;
            a.damage = 12;
            a.speed = 21.5f;
            a.angle = i * 0.21f;
            a.lateral = i * 16.0f;
            a.life = 5000;
            c.emit(a);
        }
    }
};
} // namespace loadout
