#!/bin/bash
# SwiftPM on macOS, with support for Command Line Tools without full Xcode.
set -eu
cd "$(dirname "$0")"
mkdir -p build/cache
export TMPDIR="$PWD/build" CLANG_MODULE_CACHE_PATH="$PWD/build/cache"
args=()
if [[ "$(xcode-select -p)" == */CommandLineTools ]]; then
  frameworks="$(xcode-select -p)/Library/Developer/Frameworks"
  args=(-Xswiftc -F -Xswiftc "$frameworks" -Xlinker -rpath -Xlinker "$frameworks"
        -Xlinker -rpath -Xlinker "$frameworks/../usr/lib")
fi
swift test -Xswiftc -warnings-as-errors --disable-sandbox --scratch-path build/spm --cache-path build/cache --config-path build/config --security-path build/security "${args[@]}"
