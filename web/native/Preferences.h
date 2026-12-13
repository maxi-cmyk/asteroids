#pragma once
#include "Arduino.h"
extern "C" int browser_storage_read(void *, int);
extern "C" int browser_storage_write(const void *, int);
class Preferences {
    public:
    bool begin(const char *, bool) {
        return true;
    }
    size_t getBytesLength(const char *) {
        return browser_storage_read(nullptr, 0);
    }
    size_t getBytes(const char *, void *data, size_t length) {
        return browser_storage_read(data, length);
    }
    size_t putBytes(const char *, const void *data, size_t length) {
        return browser_storage_write(data, length);
    }
    bool getBool(const char *, bool fallback) {
        return has_hold_fire ? stored_hold_fire : fallback;
    }
    bool putBool(const char *, bool value) {
        has_hold_fire = true;
        stored_hold_fire = value;
        return true;
    }
    void end() {
    }

    private:
    inline static bool has_hold_fire = false;
    inline static bool stored_hold_fire = false;
};
