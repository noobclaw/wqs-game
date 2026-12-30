#!/bin/zsh
set -eu
cd "${0:A:h}"
build=$(mktemp -d "$PWD/.studio.XXXXXX")
trap 'rm -rf "$build"' EXIT
export TMPDIR="$build"
bin="$build/renderer"
mkdir -p ../web/assets/pbr
/Library/Developer/CommandLineTools/usr/bin/clang++ -O3 -std=c++17 -fno-modules -isysroot /Library/Developer/CommandLineTools/SDKs/MacOSX.sdk -framework Cocoa -lz studio.mm -o "$bin"
"$bin"
