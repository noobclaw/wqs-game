#!/bin/sh
# Standalone launch checks plus the same Swift Testing cases used in Xcode.
set -eu
cd "$(dirname "$0")"
mkdir -p build
export CLANG_MODULE_CACHE_PATH="$PWD/build/clang"
export SWIFT_MODULECACHE_PATH="$PWD/build/swift"
swiftc -module-cache-path "$PWD/build/modules" Core/Rules.swift CLI/main.swift -o build/check-rules
build/check-rules
frameworks="$(xcode-select -p)/Library/Developer/Frameworks"
if [ -d "$frameworks/Testing.framework" ]; then
    set -- -Xswiftc -F -Xswiftc "$frameworks" -Xlinker -F -Xlinker "$frameworks" \
        -Xlinker -rpath -Xlinker "$frameworks" -Xlinker -rpath -Xlinker "$frameworks/../usr/lib"
else
    set --
fi
swift test "$@" --disable-xctest --enable-swift-testing --disable-sandbox \
    --scratch-path build/local --cache-path "$PWD/build/cache" \
    --config-path "$PWD/build/config" --security-path "$PWD/build/security"
