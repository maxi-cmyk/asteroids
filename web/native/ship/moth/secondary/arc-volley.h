#pragma once
#include "../../contracts.h"
namespace loadout {
class ArcVolleySecondary {
    public:
    static void fire(WeaponContext& c) {
        // Tight clustered shotgun blast: all bolts fly parallel along aim with zero outward spread.
        static constexpr float CLUSTER[][2] = {
            {10.0f, -3.0f},
            {10.0f, 3.0f},
            {2.0f, -12.0f},
            {2.0f, 12.0f},
            {-2.0f, 0.0f},
            {-9.0f, -7.0f},
            {-9.0f, 7.0f},
        };
        for (const auto& offset : CLUSTER) {
            ShotSpec a;
            a.damage = 5;
            a.speed = 22.0f;
            a.angle = 0.0f;
            a.forward = offset[0];
            a.lateral = offset[1];
            c.emit(a);
        }
    }
};
} // namespace loadout
