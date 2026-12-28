#!/bin/zsh
# Run with: zsh render.sh [sprites|mat|v2|bare|housings|icons|ui|sheet|1|2|3|4]
# sprites rebuilds the complete offline set. v2 only rebuilds the expansion layers.
set -eu
cd "${0:A:h}"
export TMPDIR="$PWD"
binary="$PWD/.renderer-$$"
trap 'if [[ -f "$binary" ]]; then unlink "$binary"; fi' EXIT
/Library/Developer/CommandLineTools/usr/bin/clang++ -isysroot /Library/Developer/CommandLineTools/SDKs/MacOSX.sdk -O3 -std=c++17 -fno-modules -Wall -Wextra -framework Cocoa -lz studio.mm -o "$binary"
"$binary" "$@"
