#!/bin/sh
set -eu

cd "$(dirname "$0")/../.."
artifact=$(mktemp -d /tmp/asteroids-test.XXXXXX)
trap 'rm -rf "$artifact"' EXIT
sanitizers=${SANITIZERS:-undefined}

# On macOS use the matching Xcode compiler and SDK, avoiding stale CLT stubs.
if [ "$(uname)" = Darwin ]; then
    sdk_path="$(xcode-select -p)/Platforms/MacOSX.platform/Developer/SDKs/MacOSX.sdk"
    if [ ! -d "$sdk_path" ]; then
        sdk_path=$(xcrun --show-sdk-path)
    fi
    export SDKROOT="${SDKROOT:-$sdk_path}"
    export CC="${CC:-$(xcrun --find clang)}"
    export CXX="${CXX:-$(xcrun --find clang++)}"
fi
for module in scoring difficulty score_table sentinel_lite; do
    "${CC:-cc}" -std=c17 -pedantic -Wall -Wextra -Werror \
        -fsanitize="$sanitizers" -Iengine/include -c "engine/core/$module.c" \
        -o "$artifact/$module.o"
done
"${CC:-cc}" -std=c17 -pedantic -Wall -Wextra -Werror \
    -fsanitize="$sanitizers" -Iengine/include engine/tests/host/core_test.c \
    "$artifact"/*.o -o "$artifact/core-test"
"$artifact/core-test"
"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror -fsanitize="$sanitizers" \
    -fno-sanitize-recover=all -Iengine/tests/host -Iengine/include engine/tests/host/game_test.cpp engine/src/input.cpp \
    "$artifact"/*.o -o "$artifact/game-test"
"${CXX:-c++}" -std=c++17 -Wall -Wextra -Werror -fsanitize="$sanitizers" \
    -DOLED_I2C_CLOCK_HZ=800000UL \
    -Iengine/tests/host -Iengine/include engine/tests/host/display_test.cpp \
    -o "$artifact/display-test"
"$artifact/display-test"
"$artifact/game-test"
"${CXX:-c++}" -std=c++17 -fno-builtin -Wall -Wextra -Werror -fsanitize="$sanitizers" \
    -fno-sanitize-recover=all engine/tests/host/mathf_test.cpp -o "$artifact/mathf-test"
"$artifact/mathf-test"
